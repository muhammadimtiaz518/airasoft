import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getPayloadFromRequest } from "@/lib/auth";

// Scoring: (profitGenerated × 0.6) + (phonesSold × 0.3) + (salesAmount × 0.1)
// Normalize to comparable scale: profit in 1000s, phones as-is, sales in 1000s
export const dynamic = "force-dynamic";

const PROFIT_WEIGHT = 0.6;
const PHONES_WEIGHT = 0.3;
const SALES_WEIGHT = 0.1;

// GET /api/staff/performance/ranking - staff ranked by profit score
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const period = searchParams.get("period") || "month"; // week | month | quarter

    const now = new Date();
    let start: Date;
    if (from && to) {
      start = new Date(from);
    } else if (period === "week") {
      start = new Date(now);
      start.setDate(start.getDate() - 7);
    } else if (period === "quarter") {
      start = new Date(now);
      start.setMonth(start.getMonth() - 3);
    } else {
      start = new Date(now.getFullYear(), now.getMonth(), 1);
    }
    const end = from && to ? new Date(to + "T23:59:59.999Z") : new Date();

    const sales = await prisma.sale.findMany({
      where: {
        shopId,
        date: { gte: start, lte: end },
        createdById: { not: null },
      },
      include: {
        createdBy: { select: { id: true, username: true, name: true, role: true } },
        lines: { where: { isReturned: false } },
      },
    });

    const byStaff = new Map<
      number,
      { staffId: number; staffName: string; salesAmount: number; phonesSold: number; profitGenerated: number; invoicesCreated: number }
    >();

    for (const sale of sales) {
      const uid = sale.createdById!;
      const user = sale.createdBy!;

      if (!byStaff.has(uid)) {
        byStaff.set(uid, {
          staffId: uid,
          staffName: user.name || user.username,
          salesAmount: 0,
          phonesSold: 0,
          profitGenerated: 0,
          invoicesCreated: 0,
        });
      }

      const row = byStaff.get(uid)!;
      row.salesAmount += sale.totalAmount;
      row.invoicesCreated += 1;

      for (const line of sale.lines) {
        row.phonesSold += 1;
        row.profitGenerated += line.salePrice - line.costPrice;
      }
    }

    const maxProfit = Math.max(...Array.from(byStaff.values()).map((r) => r.profitGenerated), 1);
    const maxPhones = Math.max(...Array.from(byStaff.values()).map((r) => r.phonesSold), 1);
    const maxSales = Math.max(...Array.from(byStaff.values()).map((r) => r.salesAmount), 1);

    const ranked = Array.from(byStaff.values())
      .map((r) => {
        const normProfit = r.profitGenerated / maxProfit;
        const normPhones = r.phonesSold / maxPhones;
        const normSales = r.salesAmount / maxSales;
        const score =
          normProfit * PROFIT_WEIGHT + normPhones * PHONES_WEIGHT + normSales * SALES_WEIGHT;
        return { ...r, score };
      })
      .sort((a, b) => b.score - a.score)
      .map((r, i) => ({ rank: i + 1, ...r }));

    return NextResponse.json({
      period: { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) },
      ranking: ranked,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Staff Ranking GET]", error);
    return NextResponse.json({ error: "Failed to fetch ranking" }, { status: 500 });
  }
}
