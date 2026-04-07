import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const days = 30;

    const since = new Date();
    since.setDate(since.getDate() - days);
    since.setHours(0, 0, 0, 0);

    const [lines, soldVariants, inStockByVariant, sales, stockMismatch] = await Promise.all([
      prisma.saleLine.findMany({
        where: {
          isReturned: false,
          sale: { shopId, date: { gte: since } },
        },
        include: {
          variant: { include: { product: { select: { name: true } } } },
        },
      }),
      prisma.saleLine.findMany({
        where: {
          isReturned: false,
          sale: { shopId, date: { gte: since } },
        },
        select: { variantId: true },
        distinct: ["variantId"],
      }),
      prisma.inventoryItem.groupBy({
        by: ["variantId"],
        where: { shopId, status: "IN_STOCK" },
        _count: { id: true },
      }),
      prisma.sale.findMany({
        where: {
          shopId,
          date: { gte: since },
          createdById: { not: null },
        },
        include: {
          createdBy: { select: { id: true, username: true, name: true } },
          lines: { where: { isReturned: false } },
        },
      }),
      prisma.stockAuditRecord.findMany({
        where: {
          shopId,
          missingCount: { gt: 0 },
          createdAt: { gte: since },
        },
        take: 5,
      }),
    ]);

    const soldIds = new Set(soldVariants.map((v: { variantId: number }) => v.variantId));
    const byVariant = new Map();
    for (const line of lines) {
      const key = line.variantId;
      const model = `${line.variant?.product?.name ?? "—"} — ${line.variant?.sku ?? "—"}`;
      const profit = line.salePrice - line.costPrice;
      const existing = byVariant.get(key);
      if (existing) {
        existing.totalSales += line.salePrice;
        existing.totalProfit += profit;
        existing.unitsSold += 1;
      } else {
        byVariant.set(key, {
          model,
          totalSales: line.salePrice,
          totalProfit: profit,
          unitsSold: 1,
        });
      }
    }
    const topProfit = Array.from(byVariant.values()).sort(
      (a, b) => b.totalProfit - a.totalProfit
    )[0] ?? null;

    type StockByVariant = { variantId: number; _count: { id: number } };
    const deadVariants = inStockByVariant.filter((v: StockByVariant) => !soldIds.has(v.variantId));
    const variantIds = deadVariants.map((v: StockByVariant) => v.variantId);
    const deadStockVariants =
      variantIds.length > 0
        ? await prisma.productVariant.findMany({
            where: { id: { in: variantIds } },
            select: { id: true, sku: true, product: { select: { name: true } } },
          })
        : [];
    const countMap = new Map(deadVariants.map((v: StockByVariant) => [v.variantId, v._count.id]));
    const deadStockModels = deadStockVariants.map((v: { id: number; sku: string; product: { name: string } }) => ({
      variantId: v.id,
      model: `${v.product.name} — ${v.sku}`,
      stockQty: countMap.get(v.id) ?? 0,
    }));

    const byStaff = new Map();
    for (const sale of sales) {
      const uid = sale.createdById;
      const user = sale.createdBy;
      if (!uid || !user) continue;
      if (!byStaff.has(uid)) {
        byStaff.set(uid, {
          staffName: user.name || user.username,
          salesAmount: 0,
          profitGenerated: 0,
        });
      }
      const row = byStaff.get(uid);
      row.salesAmount += sale.totalAmount;
      for (const line of sale.lines) {
        row.profitGenerated += line.salePrice - line.costPrice;
      }
    }
    const staffRanking = Array.from(byStaff.values()).sort(
      (a, b) => b.profitGenerated - a.profitGenerated
    );

    const LOW_PROFIT = 500;
    const LOW_MARGIN = 0.05;
    const alerts = [];
    const lowProfitByModel = new Map();
    for (const line of lines) {
      const profit = line.salePrice - line.costPrice;
      const margin = line.costPrice > 0 ? profit / line.costPrice : 0;
      if (profit < LOW_PROFIT || margin < LOW_MARGIN) {
        const model = `${line.variant?.product?.name ?? "—"} — ${line.variant?.sku ?? "—"}`;
        lowProfitByModel.set(model, (lowProfitByModel.get(model) ?? 0) + 1);
      }
    }
    for (const [model] of lowProfitByModel) {
      alerts.push({
        type: "LOW_PROFIT",
        message: `Low margin detected on ${model}`,
        severity: "warning",
      });
    }
    if (stockMismatch.length > 0) {
      alerts.push({
        type: "STOCK_MISMATCH",
        message: "Stock mismatch found during audit",
        severity: "high",
      });
    }

    return NextResponse.json({
      topProfitModel: topProfit,
      deadStockModels,
      staffRanking: staffRanking.slice(0, 5),
      alerts,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[AI Dashboard]", error);
    return NextResponse.json(
      { error: "Failed to fetch AI dashboard" },
      { status: 500 }
    );
  }
}
