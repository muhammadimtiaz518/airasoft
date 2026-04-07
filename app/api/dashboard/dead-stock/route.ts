import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

/**
 * GET /api/dashboard/dead-stock
 * Phones in stock not sold for a long time, with months since last sale.
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);

    const inStockByVariant = await prisma.inventoryItem.groupBy({
      by: ["variantId"],
      where: { shopId, status: "IN_STOCK" },
      _count: { id: true },
      _min: { createdAt: true },
    });

    const variantIds = inStockByVariant.map((v) => v.variantId);

    if (variantIds.length === 0) {
      return NextResponse.json({ items: [] });
    }

    const lastSaleByVariant = await prisma.saleLine.findMany({
      where: {
        isReturned: false,
        sale: { shopId },
        variantId: { in: variantIds },
      },
      select: { variantId: true, sale: { select: { date: true } } },
    });

    const lastSaleMap = new Map<number, Date>();
    const sorted = lastSaleByVariant.sort(
      (a, b) => b.sale.date.getTime() - a.sale.date.getTime()
    );
    for (const row of sorted) {
      if (!lastSaleMap.has(row.variantId)) {
        lastSaleMap.set(row.variantId, row.sale.date);
      }
    }

    const variants = await prisma.productVariant.findMany({
      where: { id: { in: variantIds } },
      select: {
        id: true,
        sku: true,
        product: { select: { name: true } },
      },
    });

    const now = new Date();
    const items = variants.map((v) => {
      const lastSold = lastSaleMap.get(v.id);
      const stockCreated = inStockByVariant.find((x) => x.variantId === v.id)?._min.createdAt;
      const refDate = lastSold ?? stockCreated ?? now;
      const daysSince = Math.floor((now.getTime() - refDate.getTime()) / (24 * 60 * 60 * 1000));
      const months = Math.floor(daysSince / 30) || 1;

      return {
        variantId: v.id,
        model: `${v.product.name} ${v.sku}`.trim(),
        monthsSinceLastSale: lastSold ? months : null,
        daysInStock: daysSince,
        neverSold: !lastSold,
        stockQty: inStockByVariant.find((x) => x.variantId === v.id)?._count.id ?? 0,
      };
    });

    const deadStock = items
      .filter((i) => i.neverSold || (i.monthsSinceLastSale != null && i.monthsSinceLastSale >= 1))
      .sort((a, b) => {
        const aMonths = a.neverSold ? 999 : a.monthsSinceLastSale ?? 0;
        const bMonths = b.neverSold ? 999 : b.monthsSinceLastSale ?? 0;
        return bMonths - aMonths;
      })
      .slice(0, 10);

    return NextResponse.json({ items: deadStock });
  } catch (error) {
    console.error("[Dashboard Dead Stock]", error);
    return NextResponse.json(
      { error: "Failed to fetch dead stock" },
      { status: 500 }
    );
  }
}
