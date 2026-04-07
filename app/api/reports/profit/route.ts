import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { assertStaffUiPermission } from "@/lib/staff-ui-permissions";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const uiRepErr = await assertStaffUiPermission(request, shopId, "canViewReports");
    if (uiRepErr) return uiRepErr;
    const { searchParams } = new URL(request.url);
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const now = new Date();
    const defaultFrom = new Date(now);
    defaultFrom.setDate(defaultFrom.getDate() - 30);
    const dateFrom = from ? new Date(from) : defaultFrom;
    const dateTo = to ? new Date(to + "T23:59:59") : now;

    const sales = await prisma.sale.findMany({
      where: {
        shopId,
        date: { gte: dateFrom, lte: dateTo },
      },
      include: {
        lines: { select: { salePrice: true, costPrice: true } },
        accessoryLines: { select: { salePrice: true, costPrice: true, quantity: true } },
      },
    });

    let totalSales = 0;
    let totalProfit = 0;
    const byDay = new Map<string, { sales: number; profit: number }>();

    for (const s of sales) {
      const lineProfit = s.lines.reduce((sum, l) => sum + (l.salePrice - (l.costPrice ?? 0)), 0);
      const accProfit = s.accessoryLines.reduce(
        (sum, a) => sum + (a.salePrice * (a.quantity ?? 1) - (a.costPrice ?? 0)),
        0
      );
      const profit = lineProfit + accProfit;
      totalSales += s.totalAmount;
      totalProfit += profit;

      const dayKey = s.date.toISOString().split("T")[0];
      const existing = byDay.get(dayKey) ?? { sales: 0, profit: 0 };
      existing.sales += s.totalAmount;
      existing.profit += profit;
      byDay.set(dayKey, existing);
    }

    const profitByDay = Array.from(byDay.entries())
      .map(([date, data]) => ({ date, ...data }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const count = sales.length;
    const avgProfit = count > 0 ? totalProfit / count : 0;

    return NextResponse.json({
      totalSales,
      totalProfit,
      averageProfit: avgProfit,
      salesCount: count,
      profitByDay,
    });
  } catch (error) {
    console.error("[Reports Profit]", error);
    return NextResponse.json({ error: "Failed to fetch profit report" }, { status: 500 });
  }
}
