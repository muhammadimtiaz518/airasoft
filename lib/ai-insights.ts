/**
 * AI Business Insights Engine
 * Analyzes sales, inventory, profit, and dealer patterns for smart business intelligence.
 */


const LOW_STOCK_THRESHOLD = 3;
const DAYS_ANALYSIS = 30;

export type FastSellingProduct = {
  variantId: number;
  model: string;
  sku: string;
  unitsSold: number;
  currentStock: number;
  status: "FAST_SELLING";
  message: string;
};

export type SlowSellingProduct = {
  variantId: number;
  model: string;
  sku: string;
  status: "SLOW_SELLING";
  message: string;
};

export type StockLowAlert = {
  variantId: number;
  model: string;
  currentStock: number;
  minLevel: number;
  message: string;
};

export type RestockRecommendation = {
  variantId: number;
  model: string;
  avgMonthlySales: number;
  currentStock: number;
  recommendedRestock: number;
  message: string;
};

export type TopProfitProduct = {
  variantId: number;
  model: string;
  totalProfit: number;
  unitsSold: number;
};

export type DealerBuyingPattern = {
  dealerId: number;
  dealerName: string;
  topBrand: string;
  units: number;
  suggestion: string;
};

export type SalesForecast = {
  variantId: number;
  model: string;
  predictedDemand: number;
  basedOnMonthlyAvg: number;
  message: string;
};

export type AIInsightsResult = {
  fastSelling: FastSellingProduct[];
  slowSelling: SlowSellingProduct[];
  stockLowAlerts: StockLowAlert[];
  restockRecommendations: RestockRecommendation[];
  topProfitProducts: TopProfitProduct[];
  dealerBuyingPatterns: DealerBuyingPattern[];
  salesForecast: SalesForecast[];
  dailySummary: string[];
};

export async function computeAIInsights(
  prisma: typeof import("@/lib/prisma").prisma,
  shopId: number,
  options?: { minStockLevel?: number; daysAnalysis?: number }
): Promise<AIInsightsResult> {
  const minStockLevel = options?.minStockLevel ?? LOW_STOCK_THRESHOLD;
  const daysAnalysis = options?.daysAnalysis ?? DAYS_ANALYSIS;

  const fromDate = new Date();
  fromDate.setDate(fromDate.getDate() - daysAnalysis);
  fromDate.setHours(0, 0, 0, 0);

  const [
    variants,
    salesByVariant,
    stockByVariant,
    inventoryWithProfit,
    dealerSales,
  ] = await Promise.all([
    prisma.productVariant.findMany({
      where: { product: { shopId } },
      include: { product: { select: { name: true } } },
    }),
    prisma.saleLine.groupBy({
      by: ["variantId"],
      where: {
        isReturned: false,
        sale: { shopId, date: { gte: fromDate } },
      },
      _count: { id: true },
      _sum: { salePrice: true, costPrice: true },
    }),
    prisma.inventoryItem.groupBy({
      by: ["variantId"],
      where: { shopId, status: "IN_STOCK" },
      _count: { id: true },
    }),
    prisma.inventoryItem.groupBy({
      by: ["variantId"],
      where: { shopId, status: "SOLD", profit: { not: null } },
      _sum: { profit: true },
      _count: { id: true },
    }),
    prisma.sale.findMany({
      where: { shopId, customer: { type: "DEALER" }, date: { gte: fromDate } },
      include: {
        customer: { select: { id: true, name: true } },
        lines: {
          where: { isReturned: false },
          include: {
            variant: { include: { product: { select: { name: true } } } },
          },
        },
      },
    }),
  ]);

  type SalesByVariantItem = (typeof salesByVariant)[number];
  const salesMap = new Map<number, SalesByVariantItem>(salesByVariant.map((s) => [s.variantId, s]));
  const stockMap = new Map<number, number>(stockByVariant.map((s) => [s.variantId, s._count.id]));
  const profitFromInventory = new Map<number, number>(
    inventoryWithProfit.map((p) => [p.variantId, p._sum.profit ?? 0])
  );
  const profitMap = new Map<number, number>();
  for (const s of salesByVariant) {
    const invProfit = profitFromInventory.get(s.variantId) ?? 0;
    const saleProfit = (s._sum.salePrice ?? 0) - (s._sum.costPrice ?? 0);
    profitMap.set(s.variantId, invProfit > 0 ? invProfit : saleProfit);
  }
  Array.from(profitFromInventory.entries()).forEach(([vid, p]) => {
    if (!profitMap.has(vid)) profitMap.set(vid, p);
  });

  const totalSold = salesByVariant.reduce((s, x) => s + x._count.id, 0);
  const avgSalesPerVariant =
    variants.length > 0 ? totalSold / variants.length : 0;
  const fastSellingThreshold = Math.max(2, Math.ceil(avgSalesPerVariant * 1.5));

  const fastSelling: FastSellingProduct[] = [];
  const slowSelling: SlowSellingProduct[] = [];
  const stockLowAlerts: StockLowAlert[] = [];
  const restockRecommendations: RestockRecommendation[] = [];
  const topProfitProducts: TopProfitProduct[] = [];
  const salesForecast: SalesForecast[] = [];

  for (const v of variants) {
    const sold = salesMap.get(v.id)?._count.id ?? 0;
    const stock = stockMap.get(v.id) ?? 0;
    const profit = profitMap.get(v.id) ?? 0;
    const modelName = `${v.product.name} — ${v.sku}`;
    const avgMonthlySales = sold; // last 30 days = ~1 month
    const weeklyAvg = sold / 4;

    if (sold >= fastSellingThreshold && stock > 0) {
      fastSelling.push({
        variantId: v.id,
        model: v.product.name,
        sku: v.sku,
        unitsSold: sold,
        currentStock: stock,
        status: "FAST_SELLING",
        message: `${v.product.name} selling fast. Only ${stock} units left.`,
      });
    }

    if (sold === 0) {
      slowSelling.push({
        variantId: v.id,
        model: v.product.name,
        sku: v.sku,
        status: "SLOW_SELLING",
        message: `${v.product.name} slow selling (no sales in ${daysAnalysis} days).`,
      });
    }

    if (stock > 0 && stock < minStockLevel) {
      stockLowAlerts.push({
        variantId: v.id,
        model: v.product.name,
        currentStock: stock,
        minLevel: minStockLevel,
        message: `Stock low for ${v.product.name}. Only ${stock} units remaining.`,
      });
    }

    const recommendedRestock = Math.max(0, Math.ceil(avgMonthlySales * 1.25 - stock));
    if (recommendedRestock > 0) {
      restockRecommendations.push({
        variantId: v.id,
        model: v.product.name,
        avgMonthlySales,
        currentStock: stock,
        recommendedRestock,
        message: `${v.product.name} average monthly sales: ${avgMonthlySales} units. Recommended restock: ${recommendedRestock} units.`,
      });
    }

    if (profit > 0) {
      topProfitProducts.push({
        variantId: v.id,
        model: v.product.name,
        totalProfit: profit,
        unitsSold: inventoryWithProfit.find((p) => p.variantId === v.id)?._count.id ?? 0,
      });
    }

    if (sold > 0) {
      const predicted = Math.ceil(avgMonthlySales * 1.1);
      salesForecast.push({
        variantId: v.id,
        model: v.product.name,
        predictedDemand: predicted,
        basedOnMonthlyAvg: avgMonthlySales,
        message: `${v.product.name} predicted demand next month: ${predicted} units.`,
      });
    }
  }

  fastSelling.sort((a, b) => b.unitsSold - a.unitsSold);
  restockRecommendations.sort((a, b) => b.recommendedRestock - a.recommendedRestock);
  topProfitProducts.sort((a, b) => b.totalProfit - a.totalProfit);
  salesForecast.sort((a, b) => b.predictedDemand - a.predictedDemand);

  const dealerBuyingPatterns: DealerBuyingPattern[] = [];
  const byDealer = new Map<
    number,
    { name: string; byProduct: Map<string, number> }
  >();

  for (const sale of dealerSales) {
    const existing = byDealer.get(sale.customerId) ?? {
      name: sale.customer.name,
      byProduct: new Map<string, number>(),
    };
    for (const line of sale.lines) {
      const p = line.variant?.product?.name ?? "Unknown";
      existing.byProduct.set(p, (existing.byProduct.get(p) ?? 0) + 1);
    }
    byDealer.set(sale.customerId, existing);
  }

  for (const [dealerId, data] of Array.from(byDealer.entries())) {
    const entries = Array.from(data.byProduct.entries()).sort((a, b) => b[1] - a[1]);
    if (entries.length > 0) {
      const [topBrand, units] = entries[0];
      dealerBuyingPatterns.push({
        dealerId,
        dealerName: data.name,
        topBrand,
        units,
        suggestion: `${data.name} frequently buys ${topBrand} devices. Offer ${topBrand} models to ${data.name}.`,
      });
    }
  }

  dealerBuyingPatterns.sort((a, b) => b.units - a.units);

  const dailySummary: string[] = [];
  if (fastSelling.length > 0) {
    dailySummary.push(`⚡ ${fastSelling[0].model} selling fast (${fastSelling[0].currentStock} left)`);
  }
  if (slowSelling.length > 0) {
    dailySummary.push(`⚠ ${slowSelling[0].model} slow selling`);
  }
  if (restockRecommendations.length > 0) {
    const r = restockRecommendations[0];
    dailySummary.push(`📦 Recommended restock: ${r.model} — ${r.recommendedRestock} units`);
  }
  if (topProfitProducts.length > 0) {
    const t = topProfitProducts[0];
    dailySummary.push(`💰 ${t.model} highest profit`);
  }
  if (dealerBuyingPatterns.length > 0) {
    dailySummary.push(`📊 ${dealerBuyingPatterns[0].dealerName} prefers ${dealerBuyingPatterns[0].topBrand}`);
  }

  return {
    fastSelling: fastSelling.slice(0, 10),
    slowSelling: slowSelling.slice(0, 10),
    stockLowAlerts: stockLowAlerts.slice(0, 10),
    restockRecommendations: restockRecommendations.slice(0, 10),
    topProfitProducts: topProfitProducts.slice(0, 10),
    dealerBuyingPatterns: dealerBuyingPatterns.slice(0, 10),
    salesForecast: salesForecast.slice(0, 10),
    dailySummary,
  };
}
