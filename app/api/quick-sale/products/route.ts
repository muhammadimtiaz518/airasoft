import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { assertStaffUiPermission, staffMayViewCostPrice } from "@/lib/staff-ui-permissions";

export const dynamic = "force-dynamic";

export type QuickSaleProduct = {
  id: string;
  type: "mobile" | "tablet" | "used_phone" | "accessory";
  name: string;
  displayName: string;
  salePrice: number;
  stockQuantity: number;
  variantId?: number;
  accessoryProductId?: number;
  usedPhoneId?: number;
  sku?: string;
  imageUrl?: string;
  purchasePrice?: number;
};

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const uiSellErr = await assertStaffUiPermission(request, shopId, "canSell");
    if (uiSellErr) return uiSellErr;
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim().toLowerCase() ?? "";
    const typeFilter = searchParams.get("type") ?? "all"; // all | mobile | used_phone | accessory | tablet

    const results: QuickSaleProduct[] = [];

    // 1. Product variants (mobiles + tablets) with IN_STOCK inventory count
    const variantsWithStock = await prisma.productVariant.findMany({
      where: { product: { shopId } },
      include: {
        product: { select: { id: true, name: true, trackIMEI: true, category: { select: { name: true } } } },
        inventory: { where: { status: "IN_STOCK" }, select: { id: true } },
      },
    });

    for (const v of variantsWithStock) {
      const stockCount = v.inventory.length;
      if (stockCount === 0) continue;
      const productType = (v.product.category?.name ?? "").toLowerCase().includes("tablet")
        ? "tablet"
        : "mobile";
      if (typeFilter !== "all" && typeFilter !== productType) continue;
      const displayName = `${v.product.name} — ${v.sku}`;
      if (q && !displayName.toLowerCase().includes(q) && !v.product.name.toLowerCase().includes(q)) continue;
      const salePrice = v.walkInPrice ?? v.defaultSalePrice;
      results.push({
        id: `v-${v.id}`,
        type: productType,
        name: v.product.name,
        displayName,
        salePrice,
        stockQuantity: stockCount,
        variantId: v.id,
        sku: v.sku,
      });
    }

    // 2. Used phones (READY_FOR_SALE)
    const usedPhones = await prisma.usedPhone.findMany({
      where: { shopId, status: "READY_FOR_SALE" },
      select: { id: true, brand: true, model: true, storage: true, color: true, expectedSalePrice: true },
    });

    for (const up of usedPhones) {
      if (typeFilter !== "all" && typeFilter !== "used_phone") continue;
      const displayName = `${up.brand} ${up.model}${up.storage ? ` ${up.storage}` : ""}${up.color ? ` ${up.color}` : ""}`;
      if (q && !displayName.toLowerCase().includes(q) && !up.brand.toLowerCase().includes(q) && !up.model.toLowerCase().includes(q)) continue;
      results.push({
        id: `u-${up.id}`,
        type: "used_phone",
        name: displayName,
        displayName,
        salePrice: up.expectedSalePrice,
        stockQuantity: 1,
        usedPhoneId: up.id,
      });
    }

    // 3. Accessories
    const accessories = await prisma.accessoryProduct.findMany({
      where: { shopId, stockQuantity: { gt: 0 } },
      select: { id: true, name: true, salePrice: true, purchasePrice: true, stockQuantity: true },
    });

    for (const a of accessories) {
      if (typeFilter !== "all" && typeFilter !== "accessory") continue;
      if (q && !a.name.toLowerCase().includes(q)) continue;
      results.push({
        id: `a-${a.id}`,
        type: "accessory",
        name: a.name,
        displayName: a.name,
        salePrice: a.salePrice,
        stockQuantity: a.stockQuantity,
        accessoryProductId: a.id,
        purchasePrice: a.purchasePrice,
      });
    }

    // Sort by name
    results.sort((a, b) => a.displayName.localeCompare(b.displayName));

    const mayCost = await staffMayViewCostPrice(request, shopId);
    if (!mayCost) {
      for (const r of results) {
        if ("purchasePrice" in r) delete (r as { purchasePrice?: number }).purchasePrice;
      }
    }

    return NextResponse.json(results);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Quick Sale Products GET]", error);
    return NextResponse.json({ error: "Failed to fetch products" }, { status: 500 });
  }
}
