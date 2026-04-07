import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { runAIBrain } from "@/lib/ai-brain";

export const dynamic = "force-dynamic";

/**
 * Daily Business Summary Report
 * GET /api/ai/daily-summary
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const result = await runAIBrain(prisma, shopId);

    const today = new Date();
    const todayStr = today.toLocaleDateString("en-PK", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    const dailyProfit = result.profitInsights.find((p) => p.period === "daily");
    const report = {
      date: todayStr,
      summary: result.dailySummary,
      todaySales: dailyProfit?.sales ?? 0,
      todayProfit: dailyProfit?.profit ?? 0,
      topProduct: result.profitInsights[0]?.topModel ?? "—",
      slowStock: result.slowStockItems.slice(0, 5).map((s) => s.variantName),
      lowStockAlerts: result.alerts.filter((a) => a.type === "LOW_STOCK").length,
      dealerReminders: result.dealerReminderCandidates.length,
    };

    return NextResponse.json(report);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[AI Daily Summary]", error);
    return NextResponse.json(
      { error: "Failed to generate summary" },
      { status: 500 }
    );
  }
}
