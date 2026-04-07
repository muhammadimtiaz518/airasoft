import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [cashSessions, expenseLines] = await Promise.all([
      prisma.staffCashDrawer.findMany({
        where: { shopId, date: { gte: today, lt: tomorrow }, closedAt: null },
        select: { openingCash: true },
      }),
      prisma.journalLine.findMany({
        where: {
          journalEntry: { shopId, date: { gte: today, lt: tomorrow } },
          account: { type: "EXPENSE" },
        },
        select: { debit: true, credit: true, account: { select: { type: true } } },
      }),
    ]);

    const cashDrawerBalance = cashSessions.reduce((s, c) => s + (c.openingCash ?? 0), 0);
    const expensesToday = expenseLines.reduce(
      (s, l) => s + (l.debit ?? 0) - (l.credit ?? 0),
      0
    );

    const bankBalance = 0;
    return NextResponse.json({
      cashDrawerBalance,
      bankBalance,
      expensesToday,
    });
  } catch (error) {
    console.error("[Dashboard Finance]", error);
    return NextResponse.json(
      { error: "Failed to fetch finance data" },
      { status: 500 }
    );
  }
}
