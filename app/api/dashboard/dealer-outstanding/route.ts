import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);

    const dealers = await prisma.customer.findMany({
      where: { shopId, type: "DEALER" },
      select: { id: true, name: true, shopName: true, phone: true, creditLimit: true, balance: true },
    });

    const dealerIds = dealers.map((d) => d.id);

    const aggregates = await prisma.dealerLedger.groupBy({
      by: ["dealerId"],
      where: { dealerId: { in: dealerIds }, shopId },
      _sum: { debit: true, credit: true },
    });

    type AggValue = { totalDebit: number; totalCredit: number };
    const aggMap = new Map<number, AggValue>(
      aggregates.map((a) => [
        a.dealerId,
        { totalDebit: a._sum.debit ?? 0, totalCredit: a._sum.credit ?? 0 },
      ])
    );

    const lastEntriesRaw = await prisma.dealerLedger.findMany({
      where: { dealerId: { in: dealerIds }, shopId },
      orderBy: [{ date: "desc" }, { id: "desc" }],
      select: { dealerId: true, balance: true },
    });
    const balanceMap = new Map<number, number>();
    for (const e of lastEntriesRaw) {
      if (!balanceMap.has(e.dealerId)) balanceMap.set(e.dealerId, e.balance);
    }

    const lastPaymentRaw = await prisma.dealerLedger.findMany({
      where: { dealerId: { in: dealerIds }, shopId, referenceType: "PAYMENT" },
      orderBy: [{ date: "desc" }, { id: "desc" }],
      select: { dealerId: true, date: true },
    });
    const lastPaymentMap = new Map<number, Date>();
    for (const e of lastPaymentRaw) {
      if (!lastPaymentMap.has(e.dealerId)) lastPaymentMap.set(e.dealerId, e.date);
    }

    const topDealersWithDue = dealers
      .map((d) => {
        const balance = balanceMap.get(d.id) ?? d.balance;
        const agg = aggMap.get(d.id) ?? { totalDebit: 0, totalCredit: 0 };
        return {
          dealerId: d.id,
          dealerName: d.name,
          shopName: d.shopName ?? null,
          phone: d.phone ?? null,
          creditLimit: d.creditLimit ?? null,
          outstandingAmount: balance,
          totalDebit: agg.totalDebit,
          totalCredit: agg.totalCredit,
          lastPaymentDate: lastPaymentMap.get(d.id)?.toISOString() ?? null,
        };
      })
      .filter((r) => r.outstandingAmount > 0)
      .sort((a, b) => b.outstandingAmount - a.outstandingAmount);

    const totalDealerReceivables = topDealersWithDue.reduce(
      (sum, d) => sum + d.outstandingAmount,
      0
    );

    const highestOutstandingDealer =
      topDealersWithDue.length > 0 ? topDealersWithDue[0] : null;

    return NextResponse.json({
      totalDealerReceivables,
      dealersWithDue: topDealersWithDue.length,
      highestOutstandingDealer: highestOutstandingDealer
        ? {
            dealerName: highestOutstandingDealer.dealerName,
            shopName: highestOutstandingDealer.shopName,
            outstandingAmount: highestOutstandingDealer.outstandingAmount,
          }
        : null,
      topDealersWithDue,
    });
  } catch (error) {
    console.error("[Dashboard dealer outstanding]", error);
    return NextResponse.json(
      { error: "Failed to fetch dealer outstanding" },
      { status: 500 }
    );
  }
}
