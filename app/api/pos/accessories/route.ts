import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { assertStaffUiPermission, staffMayViewCostPrice } from "@/lib/staff-ui-permissions";

export const dynamic = "force-dynamic";

/**
 * GET /api/pos/accessories?brand=Apple
 * Returns products, bundles, and suggested accessories (filtered by brand when provided).
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const uiSellErr = await assertStaffUiPermission(request, shopId, "canSell");
    if (uiSellErr) return uiSellErr;
    const { searchParams } = new URL(request.url);
    const brand = searchParams.get("brand")?.trim() || null;

    const [products, bundles] = await Promise.all([
      prisma.accessoryProduct.findMany({
        where: { shopId },
        select: {
          id: true,
          name: true,
          salePrice: true,
          purchasePrice: true,
          stockQuantity: true,
          suggestedForBrands: true,
        },
        orderBy: { name: "asc" },
      }),
      prisma.accessoryBundle.findMany({
        where: { shopId, isActive: true },
        include: {
          items: {
            include: {
              accessory: {
                select: { id: true, name: true, stockQuantity: true },
              },
            },
          },
        },
        orderBy: { name: "asc" },
      }),
    ]);

    const suggested =
      brand && brand.length > 0
        ? products.filter((p) => {
            const brands = p.suggestedForBrands as string[] | null;
            return Array.isArray(brands) && brands.some((b) => String(b).toLowerCase() === brand.toLowerCase());
          })
        : [];

    const mayCost = await staffMayViewCostPrice(request, shopId);
    const productList = products.map((p) => ({
      id: p.id,
      name: p.name,
      salePrice: p.salePrice,
      ...(mayCost ? { purchasePrice: p.purchasePrice ?? 0 } : {}),
      stockQuantity: p.stockQuantity,
    }));

    const bundleList = bundles.map((b) => ({
      id: b.id,
      name: b.name,
      bundlePrice: b.bundlePrice,
      items: b.items.map((i) => ({
        accessoryProductId: i.accessoryProductId,
        quantity: i.quantity,
        name: i.accessory.name,
        stockQuantity: i.accessory.stockQuantity,
      })),
    }));

    const suggestedList = suggested.map((p) => ({
      id: p.id,
      name: p.name,
      salePrice: p.salePrice,
      ...(mayCost ? { purchasePrice: p.purchasePrice ?? 0 } : {}),
      stockQuantity: p.stockQuantity,
    }));

    return NextResponse.json({
      products: productList,
      bundles: bundleList,
      suggested: suggestedList,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[POS Accessories GET]", error);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
