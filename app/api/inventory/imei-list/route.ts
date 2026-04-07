import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

/**
 * GET /api/inventory/imei-list?model=MODEL or ?variantId=ID
 * Returns IN_STOCK IMEIs for a model/variant for stock audit verification.
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const model = searchParams.get("model")?.trim();
    const variantIdParam = searchParams.get("variantId")?.trim();

    let variantId: number | null = null;

    if (variantIdParam) {
      variantId = parseInt(variantIdParam, 10);
      if (isNaN(variantId)) {
        return NextResponse.json({ error: "Invalid variantId" }, { status: 400 });
      }
    } else if (model) {
      // Search by model: "Product Name — SKU" or partial match
      const parts = model.split("—").map((p) => p.trim());
      const productName = parts[0];
      const sku = parts[1];

      const variant = await prisma.productVariant.findFirst({
        where: {
          product: {
            shopId,
            name: { contains: productName, mode: "insensitive" },
          },
          ...(sku ? { sku: { contains: sku, mode: "insensitive" } } : {}),
        },
        select: { id: true },
      });
      if (variant) variantId = variant.id;
    }

    if (!variantId) {
      return NextResponse.json(
        { error: "Provide variantId or model query parameter" },
        { status: 400 }
      );
    }

    const items = await prisma.inventoryItem.findMany({
      where: {
        shopId,
        variantId,
        status: "IN_STOCK",
      },
      select: { id: true, imei: true },
      orderBy: { id: "asc" },
    });

    return NextResponse.json({
      imeis: items.map((i) => ({ id: i.id, imei: i.imei })),
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[IMEI List]", error);
    return NextResponse.json({ error: "Failed to fetch IMEI list" }, { status: 500 });
  }
}
