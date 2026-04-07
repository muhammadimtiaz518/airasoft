import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 30);

    const inStockByVariant = await prisma.inventoryItem.groupBy({
      by: ["variantId"],
      where: { shopId, status: "IN_STOCK" },
      _count: { id: true },
    });

    const variantIds = inStockByVariant.map((v) => v.variantId);
    if (variantIds.length === 0) {
      return NextResponse.json({ rows: [] });
    }

    const lastSaleByVariant = await prisma.saleLine.findMany({
      where: {
        isReturned: false,
        sale: { shopId, date: { lte: cutoff } },
        variantId: { in: variantIds },
      },
      select: { variantId: true, sale: { select: { date: true } } },
    });

    const lastSaleMap = new Map<number, Date>();
    const sorted = [...lastSaleByVariant].sort(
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
    const rows = variants
      .map((v) => {
        const lastSale = lastSaleMap.get(v.id);
        const stockQty = inStockByVariant.find((x) => x.variantId === v.id)?._count.id ?? 0;
        if (stockQty === 0) return null;
        const daysUnsold = lastSale
          ? Math.floor((now.getTime() - lastSale.getTime()) / (24 * 60 * 60 * 1000))
          : null;
        if (daysUnsold !== null && daysUnsold < 30) return null;
        return {
          model: `${v.product.name} ${v.sku}`.trim(),
          stock: stockQty,
          lastSaleDate: lastSale ? lastSale.toISOString().split("T")[0] : null,
          daysUnsold: daysUnsold ?? "Never sold",
        };
      })
      .filter(Boolean) as { model: string; stock: number; lastSaleDate: string | null; daysUnsold: number | string }[];

    rows.sort((a, b) => {
      const aDays = typeof a.daysUnsold === "number" ? a.daysUnsold : 9999;
      const bDays = typeof b.daysUnsold === "number" ? b.daysUnsold : 9999;
      return bDays - aDays;
    });

    return NextResponse.json({ rows });
  } catch (error) {
    console.error("[Reports Dead Stock]", error);
    return NextResponse.json({ error: "Failed to fetch dead stock" }, { status: 500 });
  }
}
