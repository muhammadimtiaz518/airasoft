import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date");
    const dateStr = dateParam || new Date().toISOString().split("T")[0];
    const targetDate = new Date(dateStr);
    targetDate.setHours(0, 0, 0, 0);
    const nextDate = new Date(targetDate);
    nextDate.setDate(nextDate.getDate() + 1);

    const sales = await prisma.sale.findMany({
      where: {
        shopId,
        date: { gte: targetDate, lt: nextDate },
      },
    });

    const totalSales = sales.reduce((s, x) => s + x.totalAmount, 0);
    const cashSales = sales
      .filter((s) => String(s.paymentMethod).toLowerCase() === "cash")
      .reduce((s, x) => s + x.totalAmount, 0);
    const bankSales = sales
      .filter((s) => String(s.paymentMethod).toLowerCase() === "bank")
      .reduce((s, x) => s + x.totalAmount, 0);
    const creditSales = sales
      .filter((s) => String(s.paymentMethod).toLowerCase() === "credit")
      .reduce((s, x) => s + x.totalAmount, 0);

    const totalPaymentsReceived = sales.reduce((s, x) => s + x.paidAmount, 0);
    const cashCollected = sales
      .filter((s) => String(s.paymentMethod).toLowerCase() === "cash")
      .reduce((s, x) => s + x.paidAmount, 0);
    const bankCollected = sales
      .filter((s) => String(s.paymentMethod).toLowerCase() === "bank")
      .reduce((s, x) => s + x.paidAmount, 0);

    const returns = await prisma.saleReturn.findMany({
      where: {
        saleLine: { sale: { shopId } },
        createdAt: { gte: targetDate, lt: nextDate },
      },
      include: {
        saleLine: { select: { salePrice: true } },
      },
    });
    const totalReturns = returns.reduce((s, r) => s + (r.saleLine?.salePrice ?? 0), 0);

    let openingCash = 0;
    const cashAccount = await prisma.account.findFirst({
      where: { shopId, type: "CASH" },
    });
    if (cashAccount) {
      const todayTransactions = await prisma.accountTransaction.findMany({
        where: {
          accountId: cashAccount.id,
          createdAt: { gte: targetDate, lt: nextDate },
        },
      });
      const todayNet = todayTransactions.reduce(
        (s, t) => s + (t.type === "DEBIT" ? t.amount : -t.amount),
        0
      );
      openingCash = (cashAccount.balance ?? 0) - todayNet;
    }

    const expensesRows = await prisma.expense.findMany({
      where: { shopId, date: { gte: targetDate, lt: nextDate } },
    });
    const expenses = expensesRows.reduce((s, e) => s + e.amount, 0);
    const customerPayments = 0;
    const closingCash =
      openingCash + cashCollected + customerPayments - expenses - totalReturns;

    return NextResponse.json({
      date: dateStr,
      summary: {
        totalSales,
        cashSales,
        bankSales,
        creditSales,
        totalPaymentsReceived,
        cashCollected,
        bankCollected,
        totalReturns,
        openingCash,
        expenses,
        customerPayments,
        closingCash,
      },
      salesCount: sales.length,
      returnsCount: returns.length,
    });
  } catch (error) {
    console.error("[Daily Closing]", error);
    return NextResponse.json(
      { error: "Failed to fetch daily closing report" },
      { status: 500 }
    );
  }
}
