import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { requireOwner } from "@/lib/staff-security";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireOwner(request);
    const shopId = await requireShopId(request);
    const [settings, stockValueResult, saleDue, dealerBalance, customerBalance, khataBalance, accounts, cashDrawers, zakatPaidThisYear] = await Promise.all([
      prisma.systemSettings.findUnique({ where: { shopId_key: { shopId, key: "islamicFinance" } } }),
      prisma.inventoryItem.aggregate({ where: { shopId, status: "IN_STOCK" }, _sum: { purchasePrice: true } }),
      prisma.sale.aggregate({ where: { shopId, dueAmount: { gt: 0 } }, _sum: { dueAmount: true } }),
      prisma.customer.aggregate({ where: { shopId, type: "DEALER", balance: { gt: 0 } }, _sum: { balance: true } }),
      prisma.customer.aggregate({ where: { shopId, type: { in: ["WALK_IN", "REGULAR"] }, balance: { gt: 0 } }, _sum: { balance: true } }),
      prisma.khataCustomer.aggregate({ where: { shopId, balance: { gt: 0 } }, _sum: { balance: true } }),
      prisma.account.findMany({ where: { shopId }, select: { type: true, balance: true } }),
      prisma.staffCashDrawer.findMany({ where: { shopId, closedAt: null }, select: { openingCash: true } }),
      prisma.zakatPayment.aggregate({ where: { shopId, date: { gte: new Date(new Date().getFullYear(), 0, 1) } }, _sum: { amount: true } }),
    ]);
    const islamic = (settings?.value as { zakatRate?: number; zakatMonth?: string; zakatDay?: number; reminderDaysBefore?: number }) ?? {};
    const zakatRate = (islamic.zakatRate ?? 2.5) / 100;
    const cashBalance = accounts.filter((a) => a.type === "CASH").reduce((s, a) => s + (a.balance ?? 0), 0) + cashDrawers.reduce((s, c) => s + (c.openingCash ?? 0), 0);
    const bankBalance = accounts.filter((a) => a.type === "BANK").reduce((s, a) => s + (a.balance ?? 0), 0);
    const stockValue = stockValueResult._sum.purchasePrice ?? 0;
    const customerReceivables = (saleDue._sum.dueAmount ?? 0) + (dealerBalance._sum.balance ?? 0) + (customerBalance._sum.balance ?? 0) + (khataBalance._sum.balance ?? 0);
    const totalAssets = cashBalance + bankBalance + stockValue + customerReceivables;
    const zakatPayable = totalAssets * zakatRate;
    const zakatPaid = zakatPaidThisYear._sum.amount ?? 0;
    return NextResponse.json({ cashBalance, bankBalance, stockValue, customerReceivables, totalAssets, zakatRate: zakatRate * 100, zakatPayable, zakatPaid, settings: { zakatMonth: islamic.zakatMonth ?? "Ramadan", zakatDay: islamic.zakatDay ?? 15, reminderDaysBefore: islamic.reminderDaysBefore ?? 10 } });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN_OWNER_ONLY") return NextResponse.json({ error: "Owner access required" }, { status: 403 });
    console.error("[Zakat GET]", error);
    return NextResponse.json({ error: "Failed to calculate zakat" }, { status: 500 });
  }
}
