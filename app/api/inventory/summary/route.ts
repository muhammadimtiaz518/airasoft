import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

const LOW_STOCK_THRESHOLD = 3;

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);

    const [items, byVariantRaw] = await Promise.all([
      prisma.inventoryItem.findMany({
        where: { shopId, status: "IN_STOCK" },
        select: { variantId: true, purchasePrice: true },
      }),
      prisma.inventoryItem.groupBy({
        by: ["variantId"],
        where: { shopId, status: "IN_STOCK" },
        _count: { id: true },
      }),
    ]);

    const totalStockQuantity = items.length;
    const totalStockValue = items.reduce((s, i) => s + i.purchasePrice, 0);

    const variantCounts = new Map<number, number>(byVariantRaw.map((v) => [v.variantId, v._count.id]));
    const lowStockCount = Array.from(variantCounts.values()).filter(
      (c: number) => c < LOW_STOCK_THRESHOLD
    ).length;

    return NextResponse.json({
      totalStockQuantity,
      totalStockValue,
      lowStockCount,
    });
  } catch (error) {
    console.error("[Inventory Summary]", error);
    return NextResponse.json(
      { error: "Failed to fetch inventory summary" },
      { status: 500 }
    );
  }
}
