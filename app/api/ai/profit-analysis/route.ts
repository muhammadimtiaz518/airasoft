import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

/**
 * GET /api/ai/profit-analysis
 * Total sales and profit per model. Returns top profitable model.
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const days = Math.min(365, Math.max(7, parseInt(searchParams.get("days") || "30", 10)));
    const limit = Math.min(20, Math.max(5, parseInt(searchParams.get("limit") || "10", 10)));

    const since = new Date();
    since.setDate(since.getDate() - days);
    since.setHours(0, 0, 0, 0);

    const lines = await prisma.saleLine.findMany({
      where: {
        isReturned: false,
        sale: { shopId, date: { gte: since } },
      },
      include: {
        variant: { include: { product: { select: { name: true } } } },
      },
    });

    const byVariant = new Map<
      number,
      { model: string; variantId: number; totalSales: number; totalProfit: number; unitsSold: number }
    >();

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
          variantId: key,
          totalSales: line.salePrice,
          totalProfit: profit,
          unitsSold: 1,
        });
      }
    }

    const sorted = Array.from(byVariant.values()).sort(
      (a, b) => b.totalProfit - a.totalProfit
    );
    const top = sorted.slice(0, limit);
    const topModel = top[0];

    return NextResponse.json({
      periodDays: days,
      topProfitModel: topModel
        ? {
            model: topModel.model,
            variantId: topModel.variantId,
            totalSales: topModel.totalSales,
            totalProfit: topModel.totalProfit,
            unitsSold: topModel.unitsSold,
          }
        : null,
      byModel: top,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[AI Profit Analysis]", error);
    return NextResponse.json(
      { error: "Failed to analyze profit" },
      { status: 500 }
    );
  }
}
