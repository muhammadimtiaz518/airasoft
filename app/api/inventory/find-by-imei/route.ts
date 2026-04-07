import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getStaffSettings } from "@/lib/staff-settings";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwner } from "@/lib/staff-security";

export const dynamic = "force-dynamic";

const IMEI_REGEX = /^[0-9]{15}$/;

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    const staffSettings = await getStaffSettings(shopId);
    const hideCost = !isOwner(payload?.role);
    const showSalePrice = isOwner(payload?.role) || staffSettings.allowStaffViewSalePrice;

    const { searchParams } = new URL(request.url);
    const imei = searchParams.get("imei")?.trim();
    const customerType = (searchParams.get("customerType") || "WALK_IN").toUpperCase();
    if (!imei) {
      return NextResponse.json({ error: "imei query parameter is required" }, { status: 400 });
    }
    if (!IMEI_REGEX.test(imei)) {
      return NextResponse.json(
        { error: "IMEI must be exactly 15 digits.", found: false },
        { status: 400 }
      );
    }

    const itemInStock = await prisma.inventoryItem.findFirst({
      where: { shopId, imei, status: "IN_STOCK" },
      include: {
        variant: {
          select: {
            id: true,
            sku: true,
            defaultSalePrice: true,
            walkInPrice: true,
            dealerPrice: true,
            vipDealerPrice: true,
            product: { select: { id: true, name: true, trackIMEI: true } },
          },
        },
      },
    });

    if (itemInStock) {
      const v = itemInStock.variant;
      const fallback = v.defaultSalePrice ?? 0;
      let salePrice = fallback;
      if (customerType === "DEALER") {
        salePrice = v.vipDealerPrice ?? v.dealerPrice ?? fallback;
      } else {
        salePrice = v.walkInPrice ?? fallback;
      }
      const costPrice = itemInStock.purchasePrice;
      const price = Number(salePrice);
      const walkIn = v.walkInPrice ?? v.defaultSalePrice ?? 0;
      const dealer = v.vipDealerPrice ?? v.dealerPrice ?? walkIn;
      const item: Record<string, unknown> = {
        id: itemInStock.id,
        imei: itemInStock.imei,
        productName: `${v.product.name} — ${v.sku}`,
        model: `${v.product.name} — ${v.sku}`,
        price: showSalePrice ? price : null,
        walkInPrice: showSalePrice ? Number(walkIn) : null,
        dealerPrice: showSalePrice ? Number(dealer) : null,
        costPrice: hideCost ? undefined : costPrice,
        status: "IN_STOCK",
        variantId: itemInStock.variantId,
        purchasePrice: hideCost ? undefined : costPrice,
        variant: {
          ...v,
          sku: v.sku,
          salePrice: showSalePrice ? price : null,
        },
      };
      return NextResponse.json({ found: true, item });
    }

    const itemSold = await prisma.inventoryItem.findFirst({
      where: { shopId, imei, status: "SOLD" },
    });
    if (itemSold) {
      return NextResponse.json(
        { error: "IMEI already sold.", found: false, status: "SOLD" },
        { status: 404 }
      );
    }

    return NextResponse.json({ error: "IMEI not found", found: false }, { status: 404 });
  } catch (error) {
    console.error("[Inventory find-by-imei]", error);
    return NextResponse.json(
      { error: "Failed to lookup IMEI" },
      { status: 500 }
    );
  }
}
