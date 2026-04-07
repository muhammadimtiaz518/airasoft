import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);

    const items = await prisma.inventoryItem.findMany({
      where: { shopId, status: "IN_STOCK" },
      include: {
        variant: {
          select: {
            id: true,
            sku: true,
            product: { select: { name: true } },
          },
        },
      },
    });

    const byVariant = new Map<
      number,
      { product: string; sku: string; stockQty: number; costPrice: number; totalValue: number }
    >();

    for (const item of items) {
      const key = item.variantId;
      if (!byVariant.has(key)) {
        byVariant.set(key, {
          product: item.variant.product.name,
          sku: item.variant.sku,
          stockQty: 0,
          costPrice: item.purchasePrice,
          totalValue: 0,
        });
      }
      const row = byVariant.get(key)!;
      row.stockQty += 1;
      row.totalValue += item.purchasePrice;
    }

    const rows = Array.from(byVariant.values()).map((r) => ({
      product: `${r.product} — ${r.sku}`,
      stockQuantity: r.stockQty,
      costPrice: r.costPrice,
      totalValue: r.totalValue,
    }));

    const totalInventoryValue = rows.reduce((sum, r) => sum + r.totalValue, 0);

    return NextResponse.json({ rows, totalInventoryValue });
  } catch (error) {
    console.error("[Reports Stock Value]", error);
    return NextResponse.json({ error: "Failed to fetch stock value" }, { status: 500 });
  }
}
