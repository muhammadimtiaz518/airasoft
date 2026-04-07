import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

// GET /api/reports/trial-balance?from=YYYY-MM-DD&to=YYYY-MM-DD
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
      where: dateFilter,
      include: { account: true },
    });

    const byAccount = new Map<
      number,
      { account: { id: number; code: string; name: string }; debit: number; credit: number }
    >();

    for (const line of lines) {
      const existing = byAccount.get(line.accountId);
      const debit = line.debit || 0;
      const credit = line.credit || 0;
      if (existing) {
        existing.debit += debit;
        existing.credit += credit;
      } else {
        byAccount.set(line.accountId, {
          account: line.account,
          debit,
          credit,
        });
      }
    }

    const rows = Array.from(byAccount.entries())
      .map(([, v]) => ({
        accountId: v.account.id,
        code: v.account.code,
        name: v.account.name,
        totalDebit: v.debit,
        totalCredit: v.credit,
        balance: v.debit - v.credit,
      }))
      .sort((a, b) => a.code.localeCompare(b.code));

    const totalDebit = rows.reduce((s, r) => s + r.totalDebit, 0);
    const totalCredit = rows.reduce((s, r) => s + r.totalCredit, 0);
    const isBalanced = Math.abs(totalDebit - totalCredit) < 0.01;

    return NextResponse.json({
      rows,
      totalDebit,
      totalCredit,
      isBalanced,
      from: from || null,
      to: to || null,
    });
  } catch (error) {
    console.error("[Trial Balance]", error);
    return NextResponse.json(
      { error: "Failed to generate trial balance" },
      { status: 500 }
    );
  }
}
