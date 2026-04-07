import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getPayloadFromRequest } from "@/lib/auth";

// GET /api/inventory-control/new-stock - Model Name, Quantity for print
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const stockByVariant = await prisma.inventoryItem.groupBy({
      by: ["variantId"],
      where: {
        shopId,
        status: "IN_STOCK",
        variant: { product: { shopId } },
      },
      _count: { id: true },
    });

    const variantIds = stockByVariant.map((s) => s.variantId);
    const variants = await prisma.productVariant.findMany({
      where: { id: { in: variantIds }, product: { shopId } },
      include: { product: { select: { name: true } } },
    });

    const result = variants.map((v) => {
      const count = stockByVariant.find((s) => s.variantId === v.id)?._count.id ?? 0;
      const modelName = [v.product.name, v.sku, v.ram, v.storage, v.color]
        .filter(Boolean)
        .join(" ");
      return { modelName: modelName.trim() || v.product.name, quantity: count };
    });

    return NextResponse.json(result.sort((a, b) => a.modelName.localeCompare(b.modelName)));
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Inventory Control New Stock]", error);
    return NextResponse.json({ error: "Failed to fetch" }, { status: 500 });
  }
}
