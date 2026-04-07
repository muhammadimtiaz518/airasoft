import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import {
  requirePosAccess,
  resolveStaffFeaturePermissionsForUserId,
} from "@/lib/staff-feature-permissions";
import { assertStaffUiPermission, staffMayViewCostPrice } from "@/lib/staff-ui-permissions";

export const dynamic = "force-dynamic";

/**
 * GET /api/pos/grid?customerType=WALK_IN
 * Returns product grid data for Super POS: smartphones, accessories, usedPhones, bundles.
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const posErr = await requirePosAccess(request, shopId);
    if (posErr) return posErr;
    const uiSellErr = await assertStaffUiPermission(request, shopId, "canSell");
    if (uiSellErr) return uiSellErr;
    const payload = await getPayloadFromRequest(request);
    const perms = payload
      ? await resolveStaffFeaturePermissionsForUserId(payload.userId, shopId)
      : null;
    const priceView = perms?.priceView ?? false;
    const mayViewCost = await staffMayViewCostPrice(request, shopId);
    const hideCost = !mayViewCost;
    const showSalePrice = priceView;
    const { searchParams } = new URL(request.url);
    const customerType = (searchParams.get("customerType") || "WALK_IN").toUpperCase();

    const [inStockItems, accessoryProducts, bundles, usedPhones] = await Promise.all([
      prisma.inventoryItem.findMany({
        where: { shopId, status: "IN_STOCK" },
        include: {
          variant: {
            select: {
              id: true,
              sku: true,
              defaultSalePrice: true,
              walkInPrice: true,
              dealerPrice: true,
              vipDealerPrice: true,
              product: { select: { id: true, name: true, brand: { select: { name: true } } } },
            },
          },
        },
        orderBy: { id: "desc" },
        take: 60,
      }),
      prisma.accessoryProduct.findMany({
        where: { shopId, stockQuantity: { gt: 0 } },
        select: { id: true, name: true, salePrice: true, purchasePrice: true, stockQuantity: true },
        orderBy: { name: "asc" },
        take: 80,
      }),
      prisma.accessoryBundle.findMany({
        where: { shopId, isActive: true },
        include: {
          items: {
            include: {
              accessory: { select: { id: true, name: true, stockQuantity: true } },
            },
          },
        },
        orderBy: { name: "asc" },
        take: 20,
      }),
      prisma.usedPhone.findMany({
        where: { shopId, status: "READY_FOR_SALE" },
        select: { id: true, brand: true, model: true, imei1: true, expectedSalePrice: true, purchasePrice: true },
        take: 30,
      }),
    ]);

    const fallbackPrice = (v: { defaultSalePrice: number; walkInPrice?: number | null; dealerPrice?: number | null; vipDealerPrice?: number | null }) => {
      const fallback = v.defaultSalePrice ?? 0;
      return customerType === "DEALER" ? (v.vipDealerPrice ?? v.dealerPrice ?? fallback) : (v.walkInPrice ?? fallback);
    };

    const smartphones = inStockItems.map((inv) => {
      const v = inv.variant;
      const price = showSalePrice ? Number(fallbackPrice(v)) : 0;
      const productName = (v.product as { name: string }).name;
      const brandName = (v.product as { brand?: { name: string } })?.brand?.name ?? "";
      return {
        inventoryId: inv.id,
        variantId: v.id,
        imei: inv.imei,
        productName: `${productName} — ${v.sku}`,
        brandName,
        price,
        costPrice: hideCost ? undefined : inv.purchasePrice,
      };
    });

    const accessories = accessoryProducts.map((p) => ({
      id: p.id,
      name: p.name,
      salePrice: showSalePrice ? p.salePrice : 0,
      purchasePrice: hideCost ? undefined : (p.purchasePrice ?? 0),
      stockQuantity: p.stockQuantity,
    }));

    const bundleList = bundles.map((b) => ({
      id: b.id,
      name: b.name,
      bundlePrice: showSalePrice ? b.bundlePrice : 0,
      items: b.items.map((i) => ({
        accessoryProductId: i.accessoryProductId,
        quantity: i.quantity,
        name: i.accessory.name,
        stockQuantity: i.accessory.stockQuantity,
      })),
    }));

    const usedList = usedPhones.map((u) => ({
      id: u.id,
      label: `${u.brand} ${u.model}`,
      imei1: u.imei1,
      expectedSalePrice: showSalePrice ? u.expectedSalePrice : 0,
      purchasePrice: hideCost ? undefined : u.purchasePrice,
    }));

    return NextResponse.json({
      smartphones,
      accessories,
      bundles: bundleList,
      usedPhones: usedList,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[POS Grid]", error);
    return NextResponse.json({ error: "Failed to load grid" }, { status: 500 });
  }
}
