import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { computeAIInsights } from "@/lib/ai-insights";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const minStock = request.nextUrl.searchParams.get("minStock");
    const days = request.nextUrl.searchParams.get("days");

    const result = await computeAIInsights(prisma, shopId, {
      minStockLevel: minStock ? parseInt(minStock, 10) : undefined,
      daysAnalysis: days ? parseInt(days, 10) : undefined,
    });

    return NextResponse.json({
      ...result,
      restockRecommendations: result.restockRecommendations.map((r) => ({
        variantId: r.variantId,
        model: r.model,
        avgMonthlySales: r.avgMonthlySales,
        recommendedRestock: r.recommendedRestock,
        message: r.message,
      })),
      smartStockSuggestions: result.restockRecommendations.map((r) => ({
        variantId: r.variantId,
        model: r.model,
        message: r.message,
        recommendedRestock: r.recommendedRestock,
        currentStock: r.currentStock,
        weeklyAverage: r.avgMonthlySales / 4,
      })),
      slowSellingAlerts: result.slowSelling.map((s) => ({
        variantId: s.variantId,
        model: s.model,
        message: s.message,
      })),
      topProfitPhones: result.topProfitProducts.map((p) => ({
        variantId: p.variantId,
        model: p.model,
        profit: p.totalProfit,
      })),
      dealerBuyingPatterns: result.dealerBuyingPatterns.map((d) => ({
        dealerId: d.dealerId,
        dealerName: d.dealerName,
        suggestion: d.suggestion,
      })),
      fastSelling: result.fastSelling.map((f) => ({
        variantId: f.variantId,
        model: f.model,
        currentStock: f.currentStock,
        message: f.message,
      })),
      stockLowAlerts: result.stockLowAlerts.map((s) => ({
        variantId: s.variantId,
        model: s.model,
        currentStock: s.currentStock,
        message: s.message,
      })),
      salesForecast: result.salesForecast.map((s) => ({
        variantId: s.variantId,
        model: s.model,
        predictedDemand: s.predictedDemand,
        message: s.message,
      })),
      dailySummary: result.dailySummary,
    });
  } catch (error) {
    console.error("[AI Retail Insights]", error);
    return NextResponse.json(
      { error: "Failed to fetch AI insights" },
      { status: 500 }
    );
  }
}
