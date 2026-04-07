import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

// GET /api/reports/cash-flow?from=YYYY-MM-DD&to=YYYY-MM-DD
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const shopId = await requireShopId(req);
    const { searchParams } = new URL(req.url);
    const from = searchParams.get("from") || "";
    const to = searchParams.get("to") || "";

    if (!from || !to) {
      return NextResponse.json(
        { error: "from and to dates are required" },
        { status: 400 }
      );
    }

    const fromDate = new Date(from);
    const toDate = new Date(to + "T23:59:59.999Z");

    const accounts = await prisma.chartOfAccount.findMany({
      where: { shopId },
      select: { id: true, code: true, type: true },
    });

    const cashIds = accounts.filter((a) => a.code === "1000" || a.code === "1010").map((a) => a.id);
    const receivablesId = accounts.find((a) => a.code === "1200")?.id;
    const payablesId = accounts.find((a) => a.code === "2000")?.id;
    const ownerCapitalId = accounts.find((a) => a.code === "3000")?.id;
    const inventoryId = accounts.find((a) => a.code === "1100")?.id;

    const isCashAccount = (id: number) => cashIds.includes(id);
    const isOwnerCapital = (id: number) => id === ownerCapitalId;
    const isInventory = (id: number) => id === inventoryId;

    const balanceAsOf = async (
      date: Date,
      accountIds: number[],
      type: "ASSET" | "LIABILITY" = "ASSET"
    ) => {
      if (accountIds.length === 0) return 0;
      const lines = await prisma.journalLine.findMany({
        where: {
          accountId: { in: accountIds },
          journalEntry: { date: { lte: date } },
        },
        select: { debit: true, credit: true },
      });
      return lines.reduce(
        (s, l) => s + (type === "ASSET" ? (l.debit || 0) - (l.credit || 0) : (l.credit || 0) - (l.debit || 0)),
        0
      );
    };

    const dayBefore = new Date(fromDate);
    dayBefore.setDate(dayBefore.getDate() - 1);

    const openingCash = await balanceAsOf(dayBefore, cashIds, "ASSET");
    const closingCash = await balanceAsOf(toDate, cashIds, "ASSET");

    const openingReceivables = receivablesId ? await balanceAsOf(dayBefore, [receivablesId], "ASSET") : 0;
    const closingReceivables = receivablesId ? await balanceAsOf(toDate, [receivablesId], "ASSET") : 0;
    const openingPayables = payablesId ? await balanceAsOf(dayBefore, [payablesId], "LIABILITY") : 0;
    const closingPayables = payablesId ? await balanceAsOf(toDate, [payablesId], "LIABILITY") : 0;

    const changeReceivables = closingReceivables - openingReceivables;
    const changePayables = closingPayables - openingPayables;

    const pnlLines = await prisma.journalLine.findMany({
      where: {
        journalEntry: { shopId, date: { gte: fromDate, lte: toDate } },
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
    const profit = totalIncome - totalExpense;

    const entries = await prisma.journalEntry.findMany({
      where: { shopId, date: { gte: fromDate, lte: toDate } },
      include: { lines: { include: { account: true } } },
    });

    let investingAssetPurchases = 0;
    let financingCapital = 0;
    let financingWithdrawals = 0;

    for (const entry of entries) {
      const cashCredit = entry.lines
        .filter((l) => isCashAccount(l.accountId))
        .reduce((s, l) => s + (l.credit || 0), 0);
      const cashDebit = entry.lines
        .filter((l) => isCashAccount(l.accountId))
        .reduce((s, l) => s + (l.debit || 0), 0);

      if (cashCredit > 0 && inventoryId) {
        const invDebit = entry.lines.find(
          (l) => l.accountId === inventoryId && (l.debit || 0) > 0
        );
        if (invDebit) investingAssetPurchases += invDebit.debit || 0;
      }
      if (cashDebit > 0 && ownerCapitalId) {
        const capCredit = entry.lines.find(
          (l) => l.accountId === ownerCapitalId && (l.credit || 0) > 0
        );
        if (capCredit) financingCapital += capCredit.credit || 0;
      }
      if (cashCredit > 0 && ownerCapitalId) {
        const capDebit = entry.lines.find(
          (l) => l.accountId === ownerCapitalId && (l.debit || 0) > 0
        );
        if (capDebit) financingWithdrawals += capDebit.debit || 0;
      }
    }

    const operatingReceivables = -changeReceivables;
    const operatingPayables = changePayables;
    const operatingTotal = profit + operatingReceivables + operatingPayables;
    const investingTotal = -investingAssetPurchases;
    const financingTotal = financingCapital - financingWithdrawals;
    const netCashFlow = operatingTotal + investingTotal + financingTotal;

    return NextResponse.json({
      operating: {
        profit,
        changeReceivables: operatingReceivables,
        changePayables: operatingPayables,
        total: operatingTotal,
      },
      investing: {
        assetPurchases: -investingAssetPurchases,
        total: investingTotal,
      },
      financing: {
        capitalInjection: financingCapital,
        withdrawals: -financingWithdrawals,
        total: financingTotal,
      },
      openingCash,
      closingCash,
      netCashFlow,
      from,
      to,
    });
  } catch (error) {
    console.error("[Cash Flow]", error);
    return NextResponse.json(
      { error: "Failed to generate cash flow statement" },
      { status: 500 }
    );
  }
}
