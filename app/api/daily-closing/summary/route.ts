import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const dateStr = searchParams.get("date") || new Date().toISOString().split("T")[0];
    const targetDate = new Date(dateStr);
    targetDate.setHours(0, 0, 0, 0);
    const nextDate = new Date(targetDate);
    nextDate.setDate(nextDate.getDate() + 1);

    // Sales for the day (with lines and accessory lines)
    const sales = await prisma.sale.findMany({
      where: { shopId, date: { gte: targetDate, lt: nextDate } },
      include: {
        lines: { where: { isReturned: false }, select: { salePrice: true } },
        accessoryLines: { select: { salePrice: true, quantity: true } },
      },
    });

    const saleIds = sales.map((s) => s.id);
    const usedPhonesSold = saleIds.length
      ? await prisma.usedPhone.findMany({
          where: { shopId, status: "SOLD", saleId: { in: saleIds } },
          select: { salePrice: true },
        })
      : [];

    const usedPhoneSales = usedPhonesSold.reduce((s, u) => s + (u.salePrice ?? 0), 0);
    let accessoriesSales = 0;
    let newPhoneSales = 0;
    for (const sale of sales) {
      accessoriesSales += sale.accessoryLines.reduce((s, l) => s + l.salePrice * l.quantity, 0);
      newPhoneSales += sale.lines.reduce((s, l) => s + l.salePrice, 0);
    }
    const totalSales = sales.reduce((s, x) => s + x.totalAmount, 0);
    const posSales = totalSales;

    // Purchases for the day (Purchase.date is string YYYY-MM-DD)
    const dateOnlyStr = targetDate.toISOString().split("T")[0];
    const purchases = await prisma.purchase.findMany({
      where: { shopId, date: dateOnlyStr, status: { not: "CANCELLED" } },
      include: {
        items: { select: { purchasePrice: true, quantity: true, condition: true } },
      },
    });

    let newPhonePurchase = 0;
    let usedPhonePurchase = 0;
    let accessoriesPurchase = 0;
    for (const p of purchases) {
      for (const item of p.items) {
        const amt = item.purchasePrice * item.quantity;
        const cond = String(item.condition || "New").toLowerCase();
        if (cond === "used" || cond === "refurbished") {
          usedPhonePurchase += amt;
        } else {
          newPhonePurchase += amt;
        }
      }
    }
    const totalPurchases = newPhonePurchase + usedPhonePurchase + accessoriesPurchase;

    // Expenses for the day (with breakdown by type)
    const expensesList = await prisma.expense.findMany({
      where: { shopId, date: { gte: targetDate, lt: nextDate } },
      orderBy: { id: "asc" },
    });
    const totalExpenses = expensesList.reduce((s, e) => s + e.amount, 0);
    let shopExpenses = 0;
    let staffPayments = 0;
    let ownerWithdrawals = 0;
    for (const e of expensesList) {
      const t = e.expenseType ?? "";
      if (t === "SHOP_EXPENSE") shopExpenses += e.amount;
      else if (t === "STAFF_PAYMENT") staffPayments += e.amount;
      else if (t === "OWNER_WITHDRAWAL" || t === "HOME_WITHDRAWAL") ownerWithdrawals += e.amount;
    }

    // Opening cash: from StaffCashDrawer (today's opening) or Account CASH balance minus today's net
    let openingCash = 0;
    const cashAccount = await prisma.account.findFirst({
      where: { shopId, type: "CASH" },
    });
    if (cashAccount) {
      const todayTx = await prisma.accountTransaction.findMany({
        where: {
          accountId: cashAccount.id,
          createdAt: { gte: targetDate, lt: nextDate },
        },
      });
      const todayNet = todayTx.reduce(
        (s, t) => s + (t.type === "DEBIT" ? t.amount : -t.amount),
        0
      );
      openingCash = (cashAccount.balance ?? 0) - todayNet;
    } else {
      // Fallback: any staff cash drawer for this date
      const drawer = await prisma.staffCashDrawer.findFirst({
        where: { shopId, date: targetDate },
        orderBy: { openedAt: "desc" },
      });
      if (drawer) openingCash = drawer.openingCash ?? 0;
    }

    const closingCash = openingCash + totalSales - totalPurchases - totalExpenses;

    // Top products today (by sale lines, non-returned): variantId, units sold, total amount
    const linesToday = await prisma.saleLine.findMany({
      where: {
        isReturned: false,
        sale: { shopId, date: { gte: targetDate, lt: nextDate } },
      },
      select: { variantId: true, salePrice: true },
    });
    const variantCounts = new Map<number, { units: number; amount: number }>();
    for (const line of linesToday) {
      const cur = variantCounts.get(line.variantId) ?? { units: 0, amount: 0 };
      cur.units += 1;
      cur.amount += line.salePrice;
      variantCounts.set(line.variantId, cur);
    }
    const topVariantIds = Array.from(variantCounts.entries())
      .sort((a, b) => b[1].units - a[1].units)
      .slice(0, 10)
      .map(([id]) => id);
    const variants =
      topVariantIds.length > 0
        ? await prisma.productVariant.findMany({
            where: { id: { in: topVariantIds } },
            select: { id: true, sku: true, product: { select: { name: true } } },
          })
        : [];
    const variantNameMap = new Map(variants.map((v) => [v.id, `${v.product.name} — ${v.sku}`]));
    const topProductsToday = topVariantIds.map((variantId) => {
      const stats = variantCounts.get(variantId)!;
      return {
        variantId,
        name: variantNameMap.get(variantId) ?? `Variant #${variantId}`,
        unitsSold: stats.units,
        totalAmount: stats.amount,
      };
    });

    // Check if day is already closed
    const existingClosing = await prisma.dailyClosingReport.findUnique({
      where: { shopId_closingDate: { shopId, closingDate: targetDate } },
    });

    return NextResponse.json({
      date: dateOnlyStr,
      alreadyClosed: !!existingClosing,
      sales: {
        posSales,
        newPhoneSales,
        usedPhoneSales,
        accessoriesSales,
        totalSales,
      },
      purchases: {
        newPhonePurchase,
        usedPhonePurchase,
        accessoriesPurchase,
        totalPurchases,
      },
      expenses: {
        totalExpenses,
        shopExpenses,
        staffPayments,
        ownerWithdrawals,
        items: expensesList.map((e) => ({
          id: e.id,
          amount: e.amount,
          description: e.description,
          category: e.category,
          expenseType: e.expenseType ?? null,
        })),
      },
      cash: {
        openingCash,
        closingCash,
        expectedCashRemaining: closingCash,
      },
      salesCount: sales.length,
      topProductsToday,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Daily Closing Summary]", error);
    return NextResponse.json(
      { error: "Failed to fetch daily closing summary" },
      { status: 500 }
    );
  }
}
