import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

/**
 * GET /api/audit/models
 * Returns list of models (variants) with IN_STOCK count for stock audit page.
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);

    const byVariant = await prisma.inventoryItem.groupBy({
      by: ["variantId"],
      where: { shopId, status: "IN_STOCK" },
      _count: { id: true },
    });

    const variantIds = byVariant.map((x) => x.variantId);
    const variants = await prisma.productVariant.findMany({
      where: { id: { in: variantIds } },
      select: {
        id: true,
        sku: true,
        product: { select: { name: true } },
      },
    });

    const countMap = new Map(byVariant.map((v) => [v.variantId, v._count.id]));
    const models = variants.map((v) => ({
      variantId: v.id,
      model: `${v.product.name} — ${v.sku}`,
      systemQty: countMap.get(v.id) ?? 0,
    }));

    return NextResponse.json(models);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Audit Models]", error);
    return NextResponse.json({ error: "Failed to fetch models" }, { status: 500 });
  }
}
