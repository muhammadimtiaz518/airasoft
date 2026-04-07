import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getStaffSettings } from "@/lib/staff-settings";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwner } from "@/lib/staff-security";

export const dynamic = "force-dynamic";

/**
 * Preload IMEI cache for offline POS.
 * Returns recent in-stock items for fast local lookup.
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    const staffSettings = await getStaffSettings(shopId);
    const hideCost = !isOwner(payload?.role);
    const { searchParams } = new URL(request.url);
    const limit = Math.min(500, Math.max(1, Number(searchParams.get("limit")) || 100));
    const imeiFilter = searchParams.get("imei")?.trim();

    const where: { shopId: number; status: string; imei?: string } = {
      shopId,
      status: "IN_STOCK",
    };
    if (imeiFilter && /^[0-9]{15}$/.test(imeiFilter)) {
      where.imei = imeiFilter;
    }

    const items = await prisma.inventoryItem.findMany({
      where,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        variant: {
          select: {
            id: true,
            sku: true,
            walkInPrice: true,
            dealerPrice: true,
            vipDealerPrice: true,
            defaultSalePrice: true,
            product: { select: { name: true } },
          },
        },
      },
    });

    const entries = items.map((item) => {
      const v = item.variant;
      const walkIn = v.walkInPrice ?? v.defaultSalePrice ?? 0;
      const dealer = v.vipDealerPrice ?? v.dealerPrice ?? walkIn;
      const entry: Record<string, unknown> = {
        imei: item.imei,
        productName: `${v.product.name} — ${v.sku}`,
        model: `${v.product.name} — ${v.sku}`,
        variant: v.sku,
        price: (isOwner(payload?.role) || staffSettings.allowStaffViewSalePrice) ? walkIn : null,
        dealerPrice: (isOwner(payload?.role) || staffSettings.allowStaffViewSalePrice) ? dealer : null,
        status: "IN_STOCK",
        variantId: item.variantId,
        inventoryId: item.id,
      };
      if (!hideCost) entry.costPrice = item.purchasePrice;
      return entry;
    });

    return NextResponse.json({ items: entries });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[IMEI cache]", error);
    return NextResponse.json({ error: "Failed to fetch cache" }, { status: 500 });
  }
}
