import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);

    const dealers = await prisma.customer.findMany({
      where: { shopId, type: "DEALER" },
      select: { id: true, name: true, shopName: true },
    });
    const dealerIds = dealers.map((d) => d.id);
    if (dealerIds.length === 0) {
      return NextResponse.json([]);
    }

    const sales = await prisma.sale.findMany({
      where: { shopId, customerId: { in: dealerIds } },
      include: {
        customer: { select: { id: true, name: true, shopName: true } },
        lines: { select: { salePrice: true, costPrice: true, isReturned: true } },
      },
    });

    const byDealer = new Map<
      number,
      { dealerName: string; shopName: string | null; phonesPurchased: number; revenue: number; profit: number }
    >();
    for (const d of dealers) {
      byDealer.set(d.id, {
        dealerName: d.name,
        shopName: d.shopName ?? null,
        phonesPurchased: 0,
        revenue: 0,
        profit: 0,
      });
    }

    for (const sale of sales) {
      const agg = byDealer.get(sale.customerId);
      if (!agg) continue;
      for (const line of sale.lines) {
        if (line.isReturned) continue;
        agg.phonesPurchased += 1;
        agg.revenue += line.salePrice;
        agg.profit += line.salePrice - line.costPrice;
      }
    }

    const result = Array.from(byDealer.values())
      .filter((a) => a.phonesPurchased > 0)
      .sort((a, b) => b.revenue - a.revenue);

    return NextResponse.json(result);
  } catch (error) {
    console.error("[Dashboard top dealers]", error);
    return NextResponse.json(
      { error: "Failed to fetch top dealers" },
      { status: 500 }
    );
  }
}
