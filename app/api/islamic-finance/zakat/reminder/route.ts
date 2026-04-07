import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

const MONTH_NAMES: Record<string, number> = {
  Muharram: 1, Safar: 2, "Rabi al-Awwal": 3, "Rabi al-Thani": 4,
  Jumada: 5, "Jumada al-Thani": 6, Rajab: 7, Shaban: 8,
  Ramadan: 9, Shawwal: 10, "Dhu al-Qadah": 11, "Dhu al-Hijjah": 12,
  "1": 1, "2": 2, "3": 3, "4": 4, "5": 5, "6": 6,
  "7": 7, "8": 8, "9": 9, "10": 10, "11": 11, "12": 12,
};

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !["OWNER", "MANAGER", "SHOP_ADMIN"].includes(payload.role)) {
      return NextResponse.json({ show: false });
    }

    const settings = await prisma.systemSettings.findUnique({
      where: { shopId_key: { shopId, key: "islamicFinance" } },
    });
    const islamic = (settings?.value as { zakatMonth?: string; zakatDay?: number; reminderDaysBefore?: number }) ?? {};
    const zakatMonth = String(islamic.zakatMonth ?? "Ramadan");
    const zakatDay = Number(islamic.zakatDay ?? 15);
    const reminderDays = Number(islamic.reminderDaysBefore ?? 10);

    const monthNum = MONTH_NAMES[zakatMonth] ?? 9;
    const dueDate = new Date(new Date().getFullYear(), monthNum - 1, zakatDay);
    if (dueDate < new Date()) {
      dueDate.setFullYear(dueDate.getFullYear() + 1);
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    dueDate.setHours(0, 0, 0, 0);
    const daysUntilDue = Math.ceil((dueDate.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));

    if (daysUntilDue > reminderDays || daysUntilDue < 0) {
      return NextResponse.json({ show: false });
    }

    const [stockValueResult, saleDue, dealerBalance, customerBalance, khataBalance, accounts, cashDrawers] = await Promise.all([
      prisma.inventoryItem.aggregate({
        where: { shopId, status: "IN_STOCK" },
        _sum: { purchasePrice: true },
      }),
      prisma.sale.aggregate({
        where: { shopId, dueAmount: { gt: 0 } },
        _sum: { dueAmount: true },
      }),
      prisma.customer.aggregate({
        where: { shopId, type: "DEALER", balance: { gt: 0 } },
        _sum: { balance: true },
      }),
      prisma.customer.aggregate({
        where: { shopId, type: { in: ["WALK_IN", "REGULAR"] }, balance: { gt: 0 } },
        _sum: { balance: true },
      }),
      prisma.khataCustomer.aggregate({
        where: { shopId, balance: { gt: 0 } },
        _sum: { balance: true },
      }),
      prisma.account.findMany({ where: { shopId }, select: { type: true, balance: true } }),
      prisma.staffCashDrawer.findMany({
        where: { shopId, closedAt: null },
        select: { openingCash: true },
      }),
    ]);

    const cashBalance =
      accounts.filter((a) => a.type === "CASH").reduce((s, a) => s + (a.balance ?? 0), 0) +
      cashDrawers.reduce((s, c) => s + (c.openingCash ?? 0), 0);
    const bankBalance = accounts
      .filter((a) => a.type === "BANK")
      .reduce((s, a) => s + (a.balance ?? 0), 0);
    const stockValue = stockValueResult._sum.purchasePrice ?? 0;
    const customerReceivables =
      (saleDue._sum.dueAmount ?? 0) +
      (dealerBalance._sum.balance ?? 0) +
      (customerBalance._sum.balance ?? 0) +
      (khataBalance._sum.balance ?? 0);

    const totalAssets = cashBalance + bankBalance + stockValue + customerReceivables;
    const zakatRate = ((settings?.value as { zakatRate?: number })?.zakatRate ?? 2.5) / 100;
    const zakatPayable = totalAssets * zakatRate;

    return NextResponse.json({
      show: true,
      totalAssets,
      zakatPayable,
      dueDate: dueDate.toISOString().slice(0, 10),
      daysUntilDue,
    });
  } catch {
    return NextResponse.json({ show: false });
  }
}
