import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

const LOW_STOCK_THRESHOLD = 3;

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const items = await prisma.inventoryItem.findMany({
      where: { shopId, status: "IN_STOCK" },
      include: {
        variant: {
          include: { product: { select: { name: true } } },
        },
      },
    });

    const byVariant = new Map<
      number,
      { variantId: number; variantName: string; sku: string; stock: number }
    >();

    for (const item of items) {
      const key = item.variantId;
      const existing = byVariant.get(key);
      const display = `${item.variant.product.name} — ${item.variant.sku}`;
      if (existing) {
        existing.stock += 1;
      } else {
        byVariant.set(key, {
          variantId: key,
          variantName: display,
          sku: item.variant.sku,
          stock: 1,
        });
      }
    }

    const lowStock = Array.from(byVariant.values())
      .filter((v) => v.stock < LOW_STOCK_THRESHOLD)
      .sort((a, b) => a.stock - b.stock)
      .map((v) => ({ ...v, minThreshold: LOW_STOCK_THRESHOLD }));

    return NextResponse.json(lowStock);
  } catch (error) {
    console.error("[Dashboard Low Stock]", error);
    return NextResponse.json(
      { error: "Failed to fetch low stock" },
      { status: 500 }
    );
  }
}
