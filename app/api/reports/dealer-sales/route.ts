import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const dealers = await prisma.customer.findMany({
      where: { shopId, type: "DEALER" },
      select: { id: true, name: true, shopName: true },
    });

    const dealerIds = dealers.map((d) => d.id);
    if (dealerIds.length === 0) {
      return NextResponse.json([]);
    }

    const dateFilter =
      from && to
        ? { date: { gte: new Date(from), lte: new Date(to) } }
        : {};

    const sales = await prisma.sale.findMany({
      where: {
        shopId,
        customerId: { in: dealerIds },
        ...dateFilter,
      },
      include: {
        customer: { select: { id: true, name: true, shopName: true } },
        lines: { select: { salePrice: true, costPrice: true } },
      },
    });

    const byDealer = new Map<
      number,
      { dealerName: string; shopName: string | null; phonesSold: number; totalRevenue: number; totalCost: number }
    >();

    for (const d of dealers) {
      byDealer.set(d.id, {
        dealerName: d.name,
        shopName: d.shopName ?? null,
        phonesSold: 0,
        totalRevenue: 0,
        totalCost: 0,
      });
    }

    for (const sale of sales) {
      const agg = byDealer.get(sale.customerId);
      if (!agg) continue;
      for (const line of sale.lines) {
        agg.phonesSold += 1;
        agg.totalRevenue += line.salePrice;
        agg.totalCost += line.costPrice;
      }
    }

    const result = Array.from(byDealer.entries()).map(([dealerId, agg]) => ({
      dealerId,
      dealerName: agg.dealerName,
      shopName: agg.shopName,
      phonesSold: agg.phonesSold,
      totalRevenue: agg.totalRevenue,
      profit: agg.totalRevenue - agg.totalCost,
    }));

    return NextResponse.json(result);
  } catch (error) {
    console.error("[Dealer Sales Report]", error);
    return NextResponse.json({ error: "Failed to fetch dealer sales" }, { status: 500 });
  }
}
