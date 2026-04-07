import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

// GET /api/reports/balance-sheet?asOf=YYYY-MM-DD
// Uses JournalLines from ASSET, LIABILITY, EQUITY accounts
// Assets = Liabilities + Equity + Net Profit
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const shopId = await requireShopId(req);
    const { searchParams } = new URL(req.url);
    const asOf = searchParams.get("asOf") || "";

    const dateFilter = asOf
      ? {
          journalEntry: {
            shopId,
            date: { lte: new Date(asOf + "T23:59:59.999Z") },
          },
        }
      : { journalEntry: { shopId } };

    const lines = await prisma.journalLine.findMany({
      where: {
        ...dateFilter,
        account: {
          type: { in: ["ASSET", "LIABILITY", "EQUITY"] },
        },
      },
      include: { account: true },
    });

    const assetByAccount = new Map<string, { code: string; name: string; balance: number }>();
    const liabilityByAccount = new Map<string, { code: string; name: string; balance: number }>();
    const equityByAccount = new Map<string, { code: string; name: string; balance: number }>();

    for (const line of lines) {
      const acc = line.account;
      const debit = line.debit || 0;
      const credit = line.credit || 0;

      const balance =
        acc.type === "ASSET" ? debit - credit : credit - debit;

      const map =
        acc.type === "ASSET"
          ? assetByAccount
          : acc.type === "LIABILITY"
            ? liabilityByAccount
            : equityByAccount;
      const existing = map.get(acc.code);
      if (existing) existing.balance += balance;
      else map.set(acc.code, { code: acc.code, name: acc.name, balance });
    }

    const assetItems = Array.from(assetByAccount.values())
      .filter((a) => Math.abs(a.balance) > 0.001)
      .sort((a, b) => a.code.localeCompare(b.code));
    const liabilityItems = Array.from(liabilityByAccount.values())
      .filter((a) => Math.abs(a.balance) > 0.001)
      .sort((a, b) => a.code.localeCompare(b.code));
    const equityItems = Array.from(equityByAccount.values())
      .filter((a) => Math.abs(a.balance) > 0.001)
      .sort((a, b) => a.code.localeCompare(b.code));

    const totalAssets = assetItems.reduce((s, a) => s + a.balance, 0);
    const totalLiabilities = liabilityItems.reduce((s, a) => s + a.balance, 0);
    const totalEquityBeforeProfit = equityItems.reduce((s, a) => s + a.balance, 0);

    // Net Profit from P&L (same period)
    const pnlDateFilter = asOf
      ? {
          journalEntry: {
            shopId,
            date: { lte: new Date(asOf + "T23:59:59.999Z") },
          },
        }
      : { journalEntry: { shopId } };
    const pnlLines = await prisma.journalLine.findMany({
      where: {
        ...pnlDateFilter,
        account: { type: { in: ["INCOME", "EXPENSE"] } },
      },
      include: { account: true },
    });
    let totalIncome = 0;
    let totalExpense = 0;
    for (const line of pnlLines) {
      const amt =
        line.account.type === "INCOME"
          ? (line.credit || 0) - (line.debit || 0)
          : (line.debit || 0) - (line.credit || 0);
      if (line.account.type === "INCOME") totalIncome += amt;
      else totalExpense += amt;
    }
    const netProfit = totalIncome - totalExpense;

    const totalEquity = totalEquityBeforeProfit + netProfit;
    const totalLiabilitiesAndEquity = totalLiabilities + totalEquity;
    const difference = totalAssets - totalLiabilitiesAndEquity;

    return NextResponse.json({
      assetItems,
      liabilityItems,
      equityItems,
      totalAssets,
      totalLiabilities,
      totalEquity,
      netProfit,
      totalLiabilitiesAndEquity,
      difference,
      asOf: asOf || null,
    });
  } catch (error) {
    console.error("[Balance Sheet]", error);
    return NextResponse.json(
      { error: "Failed to generate balance sheet" },
      { status: 500 }
    );
  }
}
