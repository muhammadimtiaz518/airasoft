import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

// GET /api/reports/profit-loss?from=YYYY-MM-DD&to=YYYY-MM-DD
// Uses JournalLines from INCOME and EXPENSE accounts
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const shopId = await requireShopId(req);
    const { searchParams } = new URL(req.url);
    const from = searchParams.get("from") || "";
    const to = searchParams.get("to") || "";

    const dateFilter =
      from && to
        ? {
            journalEntry: {
              shopId,
              date: {
                gte: new Date(from),
                lte: new Date(to + "T23:59:59.999Z"),
              },
            },
          }
        : { journalEntry: { shopId } };

    const lines = await prisma.journalLine.findMany({
      where: {
        ...dateFilter,
        account: {
          type: { in: ["INCOME", "EXPENSE"] },
        },
      },
      include: { account: true },
    });

    const incomeByAccount = new Map<string, { code: string; name: string; amount: number }>();
    const expenseByAccount = new Map<string, { code: string; name: string; amount: number }>();

    for (const line of lines) {
      const acc = line.account;
      const amount =
        acc.type === "INCOME"
          ? (line.credit || 0) - (line.debit || 0)
          : (line.debit || 0) - (line.credit || 0);

      if (acc.type === "INCOME") {
        const existing = incomeByAccount.get(acc.code);
        if (existing) existing.amount += amount;
        else incomeByAccount.set(acc.code, { code: acc.code, name: acc.name, amount });
      } else {
        const existing = expenseByAccount.get(acc.code);
        if (existing) existing.amount += amount;
        else expenseByAccount.set(acc.code, { code: acc.code, name: acc.name, amount });
      }
    }

    const incomeItems = Array.from(incomeByAccount.values())
      .filter((a) => Math.abs(a.amount) > 0.001)
      .sort((a, b) => a.code.localeCompare(b.code));
    const expenseItems = Array.from(expenseByAccount.values())
      .filter((a) => Math.abs(a.amount) > 0.001)
      .sort((a, b) => a.code.localeCompare(b.code));

    const totalIncome = incomeItems.reduce((s, a) => s + a.amount, 0);
    const totalExpense = expenseItems.reduce((s, a) => s + a.amount, 0);
    const netProfit = totalIncome - totalExpense;

    return NextResponse.json({
      incomeItems,
      expenseItems,
      totalIncome,
      totalExpense,
      netProfit,
      from: from || null,
      to: to || null,
    });
  } catch (error) {
    console.error("[Profit & Loss]", error);
    return NextResponse.json(
      { error: "Failed to generate profit & loss" },
      { status: 500 }
    );
  }
}
