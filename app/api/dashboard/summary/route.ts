import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const payload = await getPayloadFromRequest(request);
    const scopeParam = request.nextUrl.searchParams.get("scope");
    const scopeCookie = (request as Request & { cookies?: { get: (n: string) => { value?: string } } }).cookies?.get?.("scope")?.value;
    const scope = scopeParam || scopeCookie;
    const isOwnerCombined = scope === "combined" && payload && ["OWNER", "SUPER_ADMIN"].includes(payload.role);

    let shopIds: number[];
    if (isOwnerCombined) {
      if (payload!.role === "SUPER_ADMIN") {
        const all = await prisma.shop.findMany({ where: { isActive: true }, select: { id: true } });
        shopIds = all.map((s) => s.id);
      } else {
        const owned = await prisma.shop.findMany({
          where: { ownerId: payload!.userId, isActive: true },
          select: { id: true },
        });
        shopIds = owned.length > 0 ? owned.map((s) => s.id) : [payload!.shopId];
      }
    } else {
      const shopId = await requireShopId(request);
      shopIds = [shopId];
    }

    const shopId = shopIds[0];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59);

    const shopFilter = shopIds.length === 1 ? { shopId } : { shopId: { in: shopIds } };

    const [
      todaySalesResult,
      todayProfitResult,
      monthlySalesResult,
      monthlyProfitResult,
      phonesSoldResult,
      stockValueResult,
      pendingReceivablesResult,
      totalInvoicesResult,
      dealerOutstandingResult,
      customerBalanceResult,
      khataBalanceResult,
      supplierDueResult,
      usedPhoneProfitResult,
      topSellingResult,
    ] = await Promise.all([
      prisma.sale.aggregate({
        where: { ...shopFilter, date: { gte: today, lt: tomorrow } },
        _sum: { totalAmount: true },
      }),
      prisma.saleLine.aggregate({
        where: {
          isReturned: false,
          sale: { ...shopFilter, date: { gte: today, lt: tomorrow } },
        },
        _sum: { salePrice: true, costPrice: true },
      }),
      prisma.sale.aggregate({
        where: { ...shopFilter, date: { gte: monthStart, lte: monthEnd } },
        _sum: { totalAmount: true },
      }),
      prisma.saleLine.aggregate({
        where: {
          isReturned: false,
          sale: { ...shopFilter, date: { gte: monthStart, lte: monthEnd } },
        },
        _sum: { salePrice: true, costPrice: true },
      }),
      prisma.saleLine.count({
        where: {
          isReturned: false,
          sale: { ...shopFilter, date: { gte: monthStart, lte: monthEnd } },
        },
      }),
      prisma.inventoryItem.aggregate({
        where: { ...shopFilter, status: "IN_STOCK" },
        _sum: { purchasePrice: true },
      }),
      prisma.sale.aggregate({
        where: { ...shopFilter, dueAmount: { gt: 0 } },
        _sum: { dueAmount: true },
      }),
      prisma.sale.count({
        where: { ...shopFilter, date: { gte: today, lt: tomorrow } },
      }),
      prisma.customer.aggregate({
        where: { ...shopFilter, type: "DEALER", balance: { gt: 0 } },
        _sum: { balance: true },
      }),
      prisma.customer.aggregate({
        where: {
          ...shopFilter,
          type: { in: ["WALK_IN", "REGULAR"] },
          balance: { gt: 0 },
        },
        _sum: { balance: true },
      }),
      prisma.khataCustomer.aggregate({
        where: { ...shopFilter, balance: { gt: 0 } },
        _sum: { balance: true },
      }),
      prisma.ledgerEntry.findMany({
        where: { ...shopFilter, partyType: "SUPPLIER" },
        orderBy: { createdAt: "desc" },
        select: { partyId: true, balance: true },
      }),
      prisma.usedPhone.aggregate({
        where: { ...shopFilter, status: "SOLD", profit: { not: null } },
        _sum: { profit: true },
      }),
      prisma.saleLine.groupBy({
        by: ["variantId"],
        where: {
          isReturned: false,
          sale: { ...shopFilter, date: { gte: monthStart, lte: monthEnd } },
        },
        _count: { id: true },
      }),
    ]);

    const todaySales = todaySalesResult._sum.totalAmount ?? 0;
    const todayProfit =
      (todayProfitResult._sum.salePrice ?? 0) - (todayProfitResult._sum.costPrice ?? 0);
    const monthlySales = monthlySalesResult._sum.totalAmount ?? 0;
    const monthlyProfit =
      (monthlyProfitResult._sum.salePrice ?? 0) - (monthlyProfitResult._sum.costPrice ?? 0);
    const phonesSoldThisMonth = phonesSoldResult;
    const avgProfitPerPhone =
      phonesSoldThisMonth > 0 ? monthlyProfit / phonesSoldThisMonth : 0;
    const stockValue = stockValueResult._sum.purchasePrice ?? 0;
    const pendingReceivables = pendingReceivablesResult._sum.dueAmount ?? 0;
    const totalInvoicesToday = totalInvoicesResult;
    const dealerOutstanding = dealerOutstandingResult._sum.balance ?? 0;
    const customerBalance = customerBalanceResult._sum.balance ?? 0;
    const khataBalance = khataBalanceResult._sum.balance ?? 0;
    const supplierDueMap = new Map<string, number>();
    for (const e of supplierDueResult) {
      if (!supplierDueMap.has(e.partyId)) supplierDueMap.set(e.partyId, e.balance);
    }
    const supplierDue = Array.from(supplierDueMap.values())
      .filter((b) => b > 0)
      .reduce((s, b) => s + b, 0);
    const usedPhoneProfit = usedPhoneProfitResult._sum.profit ?? 0;
    const topSellingRows = topSellingResult.sort(
      (a, b) => b._count.id - a._count.id
    );
    let topSellingModel = "—";

    // Staff attendance today
    const staffAttendanceToday = await prisma.staffAttendance.findMany({
      where: { ...shopFilter, date: today },
      include: {
        user: { select: { id: true, name: true, username: true, role: true } },
      },
    });
    if (topSellingRows[0]?.variantId) {
      const v = await prisma.productVariant.findUnique({
        where: { id: topSellingRows[0].variantId },
        select: { sku: true, product: { select: { name: true } } },
      });
      topSellingModel = v ? `${v.product.name} — ${v.sku}` : "—";
    }

    // AI Alerts: low stock, negative profit, high performers
    const aiAlerts: string[] = [];
    const LOW_STOCK_THRESHOLD = 3;

    const inventoryByVariant = await prisma.inventoryItem.groupBy({
      by: ["variantId"],
      where: { ...shopFilter, status: "IN_STOCK" },
      _count: { id: true },
    });
    const variantIds = inventoryByVariant.map((x) => x.variantId);
    const variants = await prisma.productVariant.findMany({
      where: { id: { in: variantIds } },
      select: { id: true, sku: true, product: { select: { name: true } } },
    });
    const variantMap = new Map(variants.map((v) => [v.id, `${v.product.name} — ${v.sku}`]));
    for (const g of inventoryByVariant) {
      if (g._count.id < LOW_STOCK_THRESHOLD) {
        const name = variantMap.get(g.variantId) ?? `Variant #${g.variantId}`;
        aiAlerts.push(`Low stock: ${name} (${g._count.id} left)`);
      }
    }

    const negativeProfitLines = await prisma.saleLine.findMany({
      where: {
        isReturned: false,
        sale: { ...shopFilter, date: { gte: today, lt: tomorrow } },
        costPrice: { gt: 0 },
      },
      include: {
        variant: { select: { sku: true, product: { select: { name: true } } } },
      },
    });
    for (const line of negativeProfitLines) {
      const profit = line.salePrice - line.costPrice;
      if (profit < 0) {
        const name = `${line.variant.product.name} — ${line.variant.sku}`;
        aiAlerts.push(`Negative profit: ${name} (${profit.toFixed(0)})`);
      }
    }

    if (topSellingRows.length > 0 && topSellingRows[0]._count.id >= 3 && topSellingModel !== "—") {
      aiAlerts.push(`High performer: ${topSellingModel} (${topSellingRows[0]._count.id} sold this month)`);
    }

    // Stock mismatch: audits with missing phones in last 7 days
    const auditMissingSince = new Date();
    auditMissingSince.setDate(auditMissingSince.getDate() - 7);
    auditMissingSince.setHours(0, 0, 0, 0);
    const auditMissingCount = await prisma.stockAuditRecord.count({
      where: {
        ...shopFilter,
        missingCount: { gt: 0 },
        createdAt: { gte: auditMissingSince },
      },
    });
    if (auditMissingCount > 0) {
      aiAlerts.push("Stock mismatch detected — review audit report");
    }

    const grossMargin = todaySales > 0 ? (todayProfit / todaySales) * 100 : 0;

    // Last 7 days profit for chart
    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);
    const weekLines = await prisma.saleLine.findMany({
      where: {
        isReturned: false,
        sale: { ...shopFilter, date: { gte: sevenDaysAgo, lt: tomorrow } },
      },
      select: { salePrice: true, costPrice: true, sale: { select: { date: true } } },
    });
    const profitByDay = new Map<string, number>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      profitByDay.set(key, 0);
    }
    for (const line of weekLines) {
      const key = line.sale.date.toISOString().slice(0, 10);
      if (profitByDay.has(key)) {
        profitByDay.set(
          key,
          (profitByDay.get(key) ?? 0) + line.salePrice - line.costPrice
        );
      }
    }
    const last7DaysProfit = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (6 - i));
      return profitByDay.get(d.toISOString().slice(0, 10)) ?? 0;
    });

    return NextResponse.json({
      ...(isOwnerCombined && { totalShops: shopIds.length }),
      todaySales,
      todayProfit,
      grossMargin,
      monthlySales,
      monthlyProfit,
      avgProfitPerPhone,
      phonesSoldThisMonth,
      stockValue,
      pendingReceivables,
      totalInvoicesToday,
      dealerOutstanding,
      customerBalance,
      khataBalance,
      supplierDue,
      usedPhoneProfit,
      topSellingModel,
      aiAlerts,
      staffAttendanceToday,
      last7DaysProfit,
    });
  } catch (error) {
    console.error("[Dashboard Summary]", error);
    return NextResponse.json(
      { error: "Failed to fetch dashboard summary" },
      { status: 500 }
    );
  }
}
