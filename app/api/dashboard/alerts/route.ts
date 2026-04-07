import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

type Alert = {
  id: string;
  type: "urgent" | "stock" | "warning" | "info";
  title: string;
  message: string;
};

/**
 * GET /api/dashboard/alerts
 * AI-generated smart alerts for mobile shop.
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const alerts: Alert[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [
      dealerOutstanding,
      lowStockVariants,
      negativeProfitToday,
      topSearched,
      auditMissing,
    ] = await Promise.all([
      prisma.customer.aggregate({
        where: { shopId, type: "DEALER", balance: { gt: 0 } },
        _sum: { balance: true },
      }),
      prisma.inventoryItem.groupBy({
        by: ["variantId"],
        where: { shopId, status: "IN_STOCK" },
        _count: { id: true },
      }),
      prisma.saleLine.findMany({
        where: {
          isReturned: false,
          sale: { shopId, date: { gte: today, lt: tomorrow } },
          costPrice: { gt: 0 },
        },
        include: {
          variant: { select: { sku: true, product: { select: { name: true } } } },
        },
      }),
      prisma.activityLog.findMany({
        where: {
          shopId,
          action: { contains: "SEARCH" },
          createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        },
        select: { details: true },
        take: 100,
      }),
      prisma.stockAuditRecord.count({
        where: {
          shopId,
          missingCount: { gt: 0 },
          createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        },
      }),
    ]);

    const dealerIdsWithBalance = new Set(
      (await prisma.customer.findMany({
        where: { shopId, type: "DEALER", balance: { gt: 0 } },
        select: { id: true },
      })).map((d) => d.id)
    );

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const lastPayments = dealerIdsWithBalance.size > 0
      ? await prisma.dealerLedger.findMany({
          where: {
            shopId,
            dealerId: { in: Array.from(dealerIdsWithBalance) },
            referenceType: "PAYMENT",
          },
          orderBy: { date: "desc" },
          select: { dealerId: true, date: true },
        })
      : [];

    const lastPaymentByDealer = new Map<number, Date>();
    for (const p of lastPayments) {
      if (!lastPaymentByDealer.has(p.dealerId)) {
        lastPaymentByDealer.set(p.dealerId, p.date);
      }
    }

    const dealersWithOverdue = await prisma.customer.findMany({
      where: {
        shopId,
        type: "DEALER",
        balance: { gt: 0 },
        id: { in: Array.from(dealerIdsWithBalance) },
      },
      select: { id: true, name: true },
    });

    for (const d of dealersWithOverdue) {
      const lastPay = lastPaymentByDealer.get(d.id);
      if (!lastPay || lastPay < thirtyDaysAgo) {
        alerts.push({
          id: `dealer-${d.id}`,
          type: "urgent",
          title: "Urgent",
          message: `${d.name} dealer payment delayed.`,
        });
      }
    }

    const searchTerms = (topSearched || [])
      .map((a) => a.details)
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    const modelMatches = searchTerms.match(/samsung\s+a\d+|iphone\s+\d+|xiaomi|tecno|infinix|oppo|vivo/gi);
    if (modelMatches && modelMatches.length >= 3) {
      const topModel = modelMatches
        .reduce((acc: Record<string, number>, m) => {
          const key = m.trim();
          acc[key] = (acc[key] || 0) + 1;
          return acc;
        }, {});
      const sorted = Object.entries(topModel).sort((a, b) => Number(b[1]) - Number(a[1]));
      if (sorted[0]) {
        alerts.push({
          id: "stock-demand",
          type: "stock",
          title: "Stock Alert",
          message: `Customers searching for ${sorted[0][0]}.`,
        });
      }
    }

    const todayProfitResult = await prisma.saleLine.aggregate({
      where: {
        isReturned: false,
        sale: { shopId, date: { gte: today, lt: tomorrow } },
      },
      _sum: { salePrice: true, costPrice: true },
    });
    const todayProfit =
      (todayProfitResult._sum.salePrice ?? 0) - (todayProfitResult._sum.costPrice ?? 0);
    const todaySalesResult = await prisma.sale.aggregate({
      where: { shopId, date: { gte: today, lt: tomorrow } },
      _sum: { totalAmount: true },
    });
    const todaySales = todaySalesResult._sum.totalAmount ?? 0;
    const grossMargin = todaySales > 0 ? (todayProfit / todaySales) * 100 : 0;

    if (todaySales > 0 && grossMargin < 10) {
      alerts.push({
        id: "low-margin",
        type: "warning",
        title: "Low Profit Warning",
        message: `Today's gross margin is ${grossMargin.toFixed(1)}%.`,
      });
    }

    for (const line of negativeProfitToday) {
      const profit = line.salePrice - line.costPrice;
      if (profit < 0) {
        const name = `${line.variant.product.name} — ${line.variant.sku}`;
        alerts.push({
          id: `neg-${line.id}`,
          type: "warning",
          title: "Negative Profit",
          message: `${name} sold at loss.`,
        });
      }
    }

    const variantIds = lowStockVariants.map((v) => v.variantId);
    const variants = variantIds.length
      ? await prisma.productVariant.findMany({
          where: { id: { in: variantIds } },
          select: { id: true, sku: true, product: { select: { name: true } } },
        })
      : [];
    const variantMap = new Map(variants.map((v) => [v.id, `${v.product.name} — ${v.sku}`]));

    for (const g of lowStockVariants) {
      if (g._count.id < 3) {
        const name = variantMap.get(g.variantId) ?? `Variant #${g.variantId}`;
        alerts.push({
          id: `low-${g.variantId}`,
          type: "stock",
          title: "Low Stock",
          message: `${name} (${g._count.id} left)`,
        });
      }
    }

    if (auditMissing > 0) {
      alerts.push({
        id: "stock-mismatch",
        type: "urgent",
        title: "Stock Mismatch",
        message: "Stock mismatch detected — review audit report.",
      });
    }

    return NextResponse.json({
      alerts: alerts.slice(0, 15),
    });
  } catch (error) {
    console.error("[Dashboard Alerts]", error);
    return NextResponse.json(
      { error: "Failed to fetch alerts" },
      { status: 500 }
    );
  }
}
