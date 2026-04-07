import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

/**
 * Returns today's cash flow for the finance summary card:
 * todaySales, shopExpenses, staffPayments, ownerWithdrawals, openingCash, remainingCash.
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [salesResult, expenses, cashDrawers] = await Promise.all([
      prisma.sale.aggregate({
        where: { shopId, date: { gte: today, lt: tomorrow } },
        _sum: { totalAmount: true },
      }),
      prisma.expense.findMany({
        where: { shopId, date: { gte: today, lt: tomorrow } },
        select: { amount: true, expenseType: true },
      }),
      prisma.staffCashDrawer.findMany({
        where: { shopId, date: { gte: today, lt: tomorrow }, closedAt: null },
        select: { openingCash: true },
      }),
    ]);

    const todaySales = salesResult._sum.totalAmount ?? 0;
    const openingCash = cashDrawers.reduce((s, c) => s + (c.openingCash ?? 0), 0);

    let shopExpenses = 0;
    let staffPayments = 0;
    let ownerWithdrawals = 0;
    for (const e of expenses) {
      const t = e.expenseType ?? "";
      if (t === "SHOP_EXPENSE") shopExpenses += e.amount;
      else if (t === "STAFF_PAYMENT") staffPayments += e.amount;
      else if (t === "OWNER_WITHDRAWAL" || t === "HOME_WITHDRAWAL") ownerWithdrawals += e.amount;
    }

    const remainingCash = openingCash + todaySales - shopExpenses - staffPayments - ownerWithdrawals;

    return NextResponse.json({
      todaySales,
      shopExpenses,
      staffPayments,
      ownerWithdrawals,
      openingCash,
      remainingCash,
    });
  } catch (error) {
    console.error("[Dashboard Finance Card]", error);
    return NextResponse.json(
      { error: "Failed to fetch finance card" },
      { status: 500 }
    );
  }
}
