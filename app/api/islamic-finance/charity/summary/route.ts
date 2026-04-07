import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

/**
 * GET /api/islamic-finance/charity/summary
 * Dashboard summary: total zakat paid, total charity, this month, this year.
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const yearStart = new Date(now.getFullYear(), 0, 1);

    const [totalZakat, totalCharity, charityThisMonth, charityThisYear] = await Promise.all([
      prisma.zakatPayment.aggregate({
        where: { shopId },
        _sum: { amount: true },
      }),
      prisma.charityTransaction.aggregate({
        where: { shopId },
        _sum: { amount: true },
      }),
      prisma.charityTransaction.aggregate({
        where: { shopId, date: { gte: monthStart } },
        _sum: { amount: true },
      }),
      prisma.charityTransaction.aggregate({
        where: { shopId, date: { gte: yearStart } },
        _sum: { amount: true },
      }),
    ]);

    return NextResponse.json({
      totalZakatPaid: totalZakat._sum.amount ?? 0,
      totalCharityGiven: totalCharity._sum.amount ?? 0,
      charityThisMonth: charityThisMonth._sum.amount ?? 0,
      charityThisYear: charityThisYear._sum.amount ?? 0,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Charity Summary]", error);
    return NextResponse.json({ error: "Failed to fetch summary" }, { status: 500 });
  }
}
