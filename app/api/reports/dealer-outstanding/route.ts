import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);

    const dealers = await prisma.customer.findMany({
      where: { shopId, type: "DEALER" },
      select: { id: true, name: true, shopName: true, phone: true, balance: true, creditLimit: true },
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

    const result = dealers
      .map((d) => {
        const balance = balanceMap.get(d.id) ?? d.balance;
        const agg = aggMap.get(d.id) ?? { totalDebit: 0, totalCredit: 0 };
        return {
          dealerId: d.id,
          dealerName: d.name,
          shopName: d.shopName ?? null,
          phone: d.phone ?? null,
          totalDebit: agg.totalDebit,
          totalCredit: agg.totalCredit,
          balance,
          outstandingBalance: balance,
          creditLimit: d.creditLimit,
        };
      })
      .filter((r) => r.balance > 0)
      .sort((a, b) => b.balance - a.balance);

    return NextResponse.json(result);
  } catch (error) {
    console.error("[Dealer Outstanding Report]", error);
    return NextResponse.json(
      { error: "Failed to fetch dealer outstanding" },
      { status: 500 }
    );
  }
}
