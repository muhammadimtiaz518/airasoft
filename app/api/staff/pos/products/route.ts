import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { assertStaffUiPermission } from "@/lib/staff-ui-permissions";
import { getPayloadFromRequest } from "@/lib/auth";
import { getEffectiveStaffPosPermissions } from "@/lib/staff-pos-permissions";

export const dynamic = "force-dynamic";

type StaffPosProduct = {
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
  purchasePrice?: number;
  trackIMEI?: boolean;
};

/**
 * GET /api/staff/pos/products?q=&type=
 * Staff POS catalog: sale prices always; cost/purchase only when canViewCostPrice (API-enforced).
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const sellErr = await assertStaffUiPermission(request, shopId, "canSell");
    if (sellErr) return sellErr;
    const payload = await getPayloadFromRequest(request);
    if (payload) {
      const eff = await getEffectiveStaffPosPermissions(payload.userId, shopId, payload.role);
      if (!eff.canSell) {
        return NextResponse.json({ error: "POS is disabled for your account." }, { status: 403 });
      }
    }

    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim().toLowerCase() ?? "";
    const typeFilter = (searchParams.get("type") ?? "all").toLowerCase();

    const results: StaffPosProduct[] = [];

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
      const productType = (v.product.category?.name ?? "").toLowerCase().includes("tablet") ? "tablet" : "mobile";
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
        trackIMEI: v.product.trackIMEI,
      });
    }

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

    results.sort((a, b) => a.displayName.localeCompare(b.displayName));

    const mayCost =
      payload != null &&
      (await getEffectiveStaffPosPermissions(payload.userId, shopId, payload.role)).canViewCostPrice;
    if (!mayCost) {
      for (const r of results) {
        delete r.purchasePrice;
      }
    }

    return NextResponse.json(results);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Staff POS products GET]", error);
    return NextResponse.json({ error: "Failed to load products" }, { status: 500 });
  }
}
