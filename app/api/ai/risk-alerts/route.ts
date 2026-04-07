import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

const LOW_PROFIT_THRESHOLD = 500;
const LOW_MARGIN_THRESHOLD = 0.05;

/**
 * GET /api/ai/risk-alerts
 * Detect: low profit sales, large discounts, stock mismatch.
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const days = Math.min(90, Math.max(1, parseInt(searchParams.get("days") || "7", 10)));

    const since = new Date();
    since.setDate(since.getDate() - days);
    since.setHours(0, 0, 0, 0);

    const alerts: { type: string; message: string; severity: string; model?: string }[] = [];

    const lines = await prisma.saleLine.findMany({
      where: {
        isReturned: false,
        sale: { shopId, date: { gte: since } },
      },
      include: {
        variant: { include: { product: { select: { name: true } } } },
      },
    });

    const lowProfitByModel = new Map<string, { count: number; model: string }>();
    for (const line of lines) {
      const profit = line.salePrice - line.costPrice;
      const margin = line.costPrice > 0 ? profit / line.costPrice : 0;
      if (profit < LOW_PROFIT_THRESHOLD || margin < LOW_MARGIN_THRESHOLD) {
        const model = `${line.variant?.product?.name ?? "—"} — ${line.variant?.sku ?? "—"}`;
        const existing = lowProfitByModel.get(model);
        if (existing) {
          existing.count += 1;
        } else {
          lowProfitByModel.set(model, { count: 1, model });
        }
      }
    }
    for (const [, v] of lowProfitByModel) {
      alerts.push({
        type: "LOW_PROFIT",
        message: `Low margin detected on ${v.model} (${v.count} sale${v.count > 1 ? "s" : ""})`,
        severity: "warning",
        model: v.model,
      });
    }

    const stockMismatch = await prisma.stockAuditRecord.findMany({
      where: {
        shopId,
        missingCount: { gt: 0 },
        createdAt: { gte: since },
      },
      include: { staff: { select: { name: true } } },
      take: 5,
    });
    if (stockMismatch.length > 0) {
      const models = [...new Set(stockMismatch.map((r) => r.model))];
      alerts.push({
        type: "STOCK_MISMATCH",
        message: `Stock mismatch found during audit: ${models.join(", ")}`,
        severity: "high",
      });
    }

    return NextResponse.json({
      periodDays: days,
      alerts,
      count: alerts.length,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[AI Risk Alerts]", error);
    return NextResponse.json(
      { error: "Failed to fetch risk alerts" },
      { status: 500 }
    );
  }
}
