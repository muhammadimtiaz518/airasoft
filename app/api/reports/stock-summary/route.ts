import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const items = await prisma.inventoryItem.findMany({
      where: { shopId },
      include: {
        variant: {
          select: {
            id: true,
            sku: true,
            product: { select: { id: true, name: true } },
          },
        },
      },
    });

    const byVariant = new Map<
      number,
      { variantId: number; productName: string; sku: string; inStock: number; sold: number; stockValue: number }
    >();

    for (const item of items) {
      const key = item.variantId;
      if (!byVariant.has(key)) {
        byVariant.set(key, {
          variantId: item.variant.id,
          productName: item.variant.product.name,
          sku: item.variant.sku,
          inStock: 0,
          sold: 0,
          stockValue: 0,
        });
      }
      const row = byVariant.get(key)!;
      if (item.status === "IN_STOCK") {
        row.inStock += 1;
        row.stockValue += item.purchasePrice;
      } else {
        row.sold += 1;
      }
    }

    const summary = Array.from(byVariant.values()).map((r) => ({
      variantId: r.variantId,
      productName: r.productName,
      sku: r.sku,
      totalInStock: r.inStock,
      totalSold: r.sold,
      stockValue: r.stockValue,
    }));

    return NextResponse.json(summary);
  } catch (error) {
    console.error("[Stock Summary GET]", error);
    return NextResponse.json(
      { error: "Failed to fetch stock summary" },
      { status: 500 }
    );
  }
}
