/**
 * Level-12 AI Enterprise Brain System
 * Analyzes ERP data and performs automated business operations.
 */


const LOW_STOCK_THRESHOLD = 3;
const CRITICAL_STOCK_THRESHOLD = 1;
const SLOW_STOCK_DAYS = 30;
const DEALER_REMINDER_DAYS = 15;
const FAST_SELLING_DAYS = 7;
const FAST_SELLING_UNITS = 10;

export type AIAlert = {
  type: "LOW_STOCK" | "SLOW_STOCK" | "HIGH_PROFIT" | "DEALER_RISK" | "STOCK_IMBALANCE";
  severity: "info" | "warning" | "critical";
  title: string;
  message: string;
  variantId?: number;
  dealerId?: number;
  suggestedDiscount?: number;
  suggestedPrice?: number;
};

export type ReorderSuggestion = {
  variantId: number;
  variantName: string;
  currentStock: number;
  avgMonthlySales: number;
  suggestedReorder: number;
  productId: number;
  estimatedCost: number;
};

export type SlowStockItem = {
  variantId: number;
  variantName: string;
  stockAgeDays: number;
  currentPrice: number;
  suggestedDiscount: number;
  suggestedPrice: number;
};

export type DealerReminderCandidate = {
  dealerId: number;
  dealerName: string;
  shopName: string | null;
  phone: string | null;
  outstandingAmount: number;
  daysSinceLastPayment: number;
};

export type ProfitInsight = {
  period: "daily" | "weekly" | "monthly";
  profit: number;
  sales: number;
  topModel: string;
  worstModel: string;
};

export type AIBrainResult = {
  alerts: AIAlert[];
  reorderSuggestions: ReorderSuggestion[];
  slowStockItems: SlowStockItem[];
  dealerReminderCandidates: DealerReminderCandidate[];
  profitInsights: ProfitInsight[];
  fastSellingProducts: { variantId: number; model: string; unitsSold: number; days: number }[];
  dailySummary: string[];
};

export async function runAIBrain(
  prisma: typeof import("@/lib/prisma").prisma,
  shopId: number
): Promise<AIBrainResult> {
  const alerts: AIAlert[] = [];
  const reorderSuggestions: ReorderSuggestion[] = [];
  const slowStockItems: SlowStockItem[] = [];
  const dealerReminderCandidates: DealerReminderCandidate[] = [];
  const fastSellingProducts: { variantId: number; model: string; unitsSold: number; days: number }[] = [];

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  thirtyDaysAgo.setHours(0, 0, 0, 0);

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const fifteenDaysAgo = new Date();
  fifteenDaysAgo.setDate(fifteenDaysAgo.getDate() - DEALER_REMINDER_DAYS);
  fifteenDaysAgo.setHours(0, 0, 0, 0);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [
    variants,
    salesByVariant,
    stockByVariant,
    inventoryItems,
    dealerOutstanding,
    salesLast7Days,
    profitData,
  ] = await Promise.all([
    prisma.productVariant.findMany({
      where: { product: { shopId } },
      include: { product: { select: { id: true, name: true } } },
    }),
    prisma.saleLine.groupBy({
      by: ["variantId"],
      where: {
        isReturned: false,
        sale: { shopId, date: { gte: thirtyDaysAgo } },
      },
      _count: { id: true },
    }),
    prisma.inventoryItem.groupBy({
      by: ["variantId"],
      where: { shopId, status: "IN_STOCK" },
      _count: { id: true },
    }),
    prisma.inventoryItem.findMany({
      where: { shopId, status: "IN_STOCK" },
      select: { variantId: true, createdAt: true, purchasePrice: true },
    }),
    prisma.customer.findMany({
      where: { shopId, type: "DEALER" },
      select: { id: true, name: true, shopName: true, phone: true, balance: true },
    }),
    prisma.saleLine.groupBy({
      by: ["variantId"],
      where: {
        isReturned: false,
        sale: { shopId, date: { gte: sevenDaysAgo } },
      },
      _count: { id: true },
    }),
    prisma.inventoryItem.groupBy({
      by: ["variantId"],
      where: { shopId, status: "SOLD", profit: { not: null } },
      _sum: { profit: true },
      _count: { id: true },
    }),
  ]);

  const salesMap = new Map<number, number>(salesByVariant.map((s) => [s.variantId, s._count.id]));
  const stockMap = new Map<number, number>(stockByVariant.map((s) => [s.variantId, s._count.id]));
  const sales7Map = new Map<number, number>(salesLast7Days.map((s) => [s.variantId, s._count.id]));
  const profitMap = new Map<number, number>(profitData.map((p) => [p.variantId, p._sum.profit ?? 0]));

  const lastPaymentByDealer = await prisma.dealerLedger.findMany({
    where: { shopId, referenceType: "PAYMENT" },
    orderBy: { date: "desc" },
    select: { dealerId: true, date: true },
  });
  const lastPaymentMap = new Map<number, Date>();
  for (const e of lastPaymentByDealer) {
    if (!lastPaymentMap.has(e.dealerId)) lastPaymentMap.set(e.dealerId, e.date);
  }

  const dealerLedgerBalance = await prisma.dealerLedger.findMany({
    where: { shopId },
    orderBy: [{ dealerId: "asc" }, { date: "desc" }, { id: "desc" }],
    select: { dealerId: true, balance: true },
  });
  const balanceMap = new Map<number, number>();
  for (const e of dealerLedgerBalance) {
    if (!balanceMap.has(e.dealerId)) balanceMap.set(e.dealerId, e.balance);
  }

  for (const v of variants) {
    const sold = salesMap.get(v.id) ?? 0;
    const stock = stockMap.get(v.id) ?? 0;
    const sold7 = sales7Map.get(v.id) ?? 0;
    const profit = profitMap.get(v.id) ?? 0;
    const modelName = `${v.product.name} — ${v.sku}`;
    const avgMonthlySales = sold;
    const suggestedReorder = Math.max(0, Math.ceil(avgMonthlySales * 1.25 - stock));

    if (stock < LOW_STOCK_THRESHOLD && suggestedReorder > 0) {
      reorderSuggestions.push({
        variantId: v.id,
        variantName: modelName,
        currentStock: stock,
        avgMonthlySales,
        suggestedReorder,
        productId: v.product.id,
        estimatedCost: v.defaultPurchasePrice * suggestedReorder,
      });

      if (stock <= CRITICAL_STOCK_THRESHOLD) {
        alerts.push({
          type: "LOW_STOCK",
          severity: "critical",
          title: "Critical Stock",
          message: `${v.product.name} has only ${stock} unit(s). Reorder ${suggestedReorder} units.`,
          variantId: v.id,
        });
      } else {
        alerts.push({
          type: "LOW_STOCK",
          severity: "warning",
          title: "Low Stock",
          message: `${v.product.name} has ${stock} units. Suggested reorder: ${suggestedReorder}.`,
          variantId: v.id,
        });
      }
    }

    if (sold === 0 && stock > 0) {
      const variantItems = inventoryItems.filter((i) => i.variantId === v.id);
      const oldestItem = variantItems.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())[0];
      const stockAgeDays = oldestItem
        ? Math.floor((Date.now() - oldestItem.createdAt.getTime()) / (24 * 60 * 60 * 1000))
        : 0;

      if (stockAgeDays >= SLOW_STOCK_DAYS) {
        const currentPrice = v.walkInPrice ?? v.defaultSalePrice ?? 0;
        const suggestedDiscount = 5;
        const suggestedPrice = Math.round(currentPrice * (1 - suggestedDiscount / 100));

        slowStockItems.push({
          variantId: v.id,
          variantName: modelName,
          stockAgeDays,
          currentPrice,
          suggestedDiscount,
          suggestedPrice,
        });

        alerts.push({
          type: "SLOW_STOCK",
          severity: "warning",
          title: "Slow Stock",
          message: `${v.product.name} unsold for ${stockAgeDays} days. Suggest 5% discount.`,
          variantId: v.id,
          suggestedDiscount: 5,
          suggestedPrice,
        });
      }
    }

    if (sold7 >= FAST_SELLING_UNITS) {
      fastSellingProducts.push({
        variantId: v.id,
        model: v.product.name,
        unitsSold: sold7,
        days: 7,
      });
      alerts.push({
        type: "STOCK_IMBALANCE",
        severity: "info",
        title: "Fast Selling",
        message: `${v.product.name} sold ${sold7} units in 7 days. Consider increasing stock.`,
        variantId: v.id,
      });
    }

    if (profit > 0) {
      alerts.push({
        type: "HIGH_PROFIT",
        severity: "info",
        title: "High Profit Model",
        message: `${v.product.name} — Profit: ${profit.toFixed(0)}`,
        variantId: v.id,
      });
    }
  }

  for (const d of dealerOutstanding) {
    const balance = balanceMap.get(d.id) ?? d.balance ?? 0;
    if (balance <= 0) continue;

    const lastPayment = lastPaymentMap.get(d.id);
    const daysSinceLastPayment = lastPayment
      ? Math.floor((Date.now() - lastPayment.getTime()) / (24 * 60 * 60 * 1000))
      : 999;

    if (daysSinceLastPayment >= DEALER_REMINDER_DAYS) {
      dealerReminderCandidates.push({
        dealerId: d.id,
        dealerName: d.name,
        shopName: d.shopName,
        phone: d.phone,
        outstandingAmount: balance,
        daysSinceLastPayment: daysSinceLastPayment === 999 ? 999 : daysSinceLastPayment,
      });

      alerts.push({
        type: "DEALER_RISK",
        severity: balance > 50000 ? "critical" : "warning",
        title: "Dealer Outstanding",
        message: `${d.name} has outstanding ${balance.toFixed(0)} for ${daysSinceLastPayment} days.`,
        dealerId: d.id,
      });
    }
  }

  const todayStart = new Date(today);
  const weekStart = new Date(today);
  weekStart.setDate(weekStart.getDate() - 7);
  const monthStart = new Date(today);
  monthStart.setDate(monthStart.getDate() - 30);

  const [dailyProfit, weeklyProfit, monthlyProfit] = await Promise.all([
    prisma.inventoryItem.aggregate({
      where: {
        shopId,
        status: "SOLD",
        profit: { not: null },
        soldAt: { gte: todayStart },
      },
      _sum: { profit: true },
      _count: { id: true },
    }),
    prisma.inventoryItem.aggregate({
      where: {
        shopId,
        status: "SOLD",
        profit: { not: null },
        soldAt: { gte: weekStart },
      },
      _sum: { profit: true },
      _count: { id: true },
    }),
    prisma.inventoryItem.aggregate({
      where: {
        shopId,
        status: "SOLD",
        profit: { not: null },
        soldAt: { gte: monthStart },
      },
      _sum: { profit: true },
      _count: { id: true },
    }),
  ]);

  const topProfit = [...profitData].sort((a, b) => (b._sum.profit ?? 0) - (a._sum.profit ?? 0))[0];
  const worstProfit = [...profitData].filter((p) => (p._sum.profit ?? 0) < 0).sort((a, b) => (a._sum.profit ?? 0) - (b._sum.profit ?? 0))[0];

  const getModelName = (variantId: number) => {
    const v = variants.find((x) => x.id === variantId);
    return v ? v.product.name : "Unknown";
  };

  const profitInsights: ProfitInsight[] = [
    {
      period: "daily",
      profit: dailyProfit._sum.profit ?? 0,
      sales: dailyProfit._count.id,
      topModel: topProfit ? getModelName(topProfit.variantId) : "—",
      worstModel: worstProfit ? getModelName(worstProfit.variantId) : "—",
    },
    {
      period: "weekly",
      profit: weeklyProfit._sum.profit ?? 0,
      sales: weeklyProfit._count.id,
      topModel: topProfit ? getModelName(topProfit.variantId) : "—",
      worstModel: worstProfit ? getModelName(worstProfit.variantId) : "—",
    },
    {
      period: "monthly",
      profit: monthlyProfit._sum.profit ?? 0,
      sales: monthlyProfit._count.id,
      topModel: topProfit ? getModelName(topProfit.variantId) : "—",
      worstModel: worstProfit ? getModelName(worstProfit.variantId) : "—",
    },
  ];

  reorderSuggestions.sort((a, b) => b.suggestedReorder - a.suggestedReorder);
  slowStockItems.sort((a, b) => b.stockAgeDays - a.stockAgeDays);
  dealerReminderCandidates.sort((a, b) => b.outstandingAmount - a.outstandingAmount);
  fastSellingProducts.sort((a, b) => b.unitsSold - a.unitsSold);

  const dailySummary: string[] = [];
  if (alerts.some((a) => a.type === "LOW_STOCK" && a.severity === "critical")) {
    dailySummary.push("Critical: Low stock detected. Create purchase draft.");
  }
  if (reorderSuggestions.length > 0) {
    dailySummary.push(`Reorder: ${reorderSuggestions[0].variantName} — ${reorderSuggestions[0].suggestedReorder} units`);
  }
  if (slowStockItems.length > 0) {
    dailySummary.push(`Slow stock: ${slowStockItems[0].variantName} — suggest ${slowStockItems[0].suggestedDiscount}% discount`);
  }
  if (dealerReminderCandidates.length > 0) {
    dailySummary.push(`Dealer reminders: ${dealerReminderCandidates.length} dealers with outstanding > 15 days`);
  }
  if (profitInsights[0].profit > 0) {
    dailySummary.push(`Today's profit: ${profitInsights[0].profit.toFixed(0)}`);
  }
  if (fastSellingProducts.length > 0) {
    dailySummary.push(`Fast selling: ${fastSellingProducts[0].model} — ${fastSellingProducts[0].unitsSold} units in 7 days`);
  }

  return {
    alerts: alerts.slice(0, 20),
    reorderSuggestions: reorderSuggestions.slice(0, 10),
    slowStockItems: slowStockItems.slice(0, 10),
    dealerReminderCandidates: dealerReminderCandidates.slice(0, 10),
    profitInsights,
    fastSellingProducts: fastSellingProducts.slice(0, 10),
    dailySummary,
  };
}
