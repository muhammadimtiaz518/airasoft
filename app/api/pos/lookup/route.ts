import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getStaffSettings } from "@/lib/staff-settings";
import { requireFeature } from "@/lib/shop-features";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwner } from "@/lib/staff-security";

const IMEI_REGEX = /^[0-9]{15}$/;

/**
 * GET /api/pos/lookup?code=XXX
 * Lookup by IMEI (15 digits) or barcode/SKU.
 * Barcode scanners send code + Enter; this supports both.
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const featureErr = await requireFeature(shopId, "POS");
    if (featureErr) return featureErr;
    const payload = await getPayloadFromRequest(request);
    const staffSettings = await getStaffSettings(shopId);
    const hideCost = !isOwner(payload?.role);
    const showSalePrice = isOwner(payload?.role) || staffSettings.allowStaffViewSalePrice;

    const { searchParams } = new URL(request.url);
    const code = searchParams.get("code")?.trim();
    const customerType = (searchParams.get("customerType") || "WALK_IN").toUpperCase();
    if (!code) {
      return NextResponse.json({ error: "code query parameter is required" }, { status: 400 });
    }

    // 1. IMEI lookup (15 digits)
    if (IMEI_REGEX.test(code)) {
      const itemInStock = await prisma.inventoryItem.findFirst({
        where: { shopId, imei: code, status: "IN_STOCK" },
        include: {
          variant: {
            select: {
              id: true,
              sku: true,
              defaultSalePrice: true,
              walkInPrice: true,
              dealerPrice: true,
              vipDealerPrice: true,
              product: { select: { id: true, name: true, trackIMEI: true, brand: { select: { name: true } } } },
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
        const brandName = (v.product as { brand?: { name: string } })?.brand?.name ?? "";
        const item: Record<string, unknown> = {
          id: itemInStock.id,
          imei: itemInStock.imei,
          productName: `${v.product.name} — ${v.sku}`,
          model: `${v.product.name} — ${v.sku}`,
          brandName,
          price: showSalePrice ? price : null,
          walkInPrice: showSalePrice ? Number(walkIn) : null,
          dealerPrice: showSalePrice ? Number(dealer) : null,
          costPrice: hideCost ? undefined : costPrice,
          status: "IN_STOCK",
          variantId: itemInStock.variantId,
          purchasePrice: hideCost ? undefined : costPrice,
          variant: { ...v, sku: v.sku, salePrice: showSalePrice ? price : null },
        };
        return NextResponse.json({ found: true, type: "imei", item });
      }

      const itemSold = await prisma.inventoryItem.findFirst({
        where: { shopId, imei: code, status: "SOLD" },
      });
      if (itemSold) {
        return NextResponse.json(
          { error: "IMEI already sold.", found: false, status: "SOLD" },
          { status: 404 }
        );
      }
      return NextResponse.json({ error: "IMEI not found", found: false }, { status: 404 });
    }

    // 2. Barcode/SKU lookup - try exact SKU first, then contains
    let itemBySku = await prisma.inventoryItem.findFirst({
      where: {
        shopId,
        status: "IN_STOCK",
        variant: { sku: { equals: code, mode: "insensitive" } },
      },
      include: {
        variant: {
          select: {
            id: true,
            sku: true,
            defaultSalePrice: true,
            walkInPrice: true,
            dealerPrice: true,
            vipDealerPrice: true,
            product: { select: { id: true, name: true, trackIMEI: true, brand: { select: { name: true } } } },
          },
        },
      },
    });

    if (!itemBySku) {
      itemBySku = await prisma.inventoryItem.findFirst({
        where: {
          shopId,
          status: "IN_STOCK",
          variant: {
            OR: [
              { sku: { contains: code, mode: "insensitive" } },
              { product: { name: { contains: code, mode: "insensitive" } } },
            ],
          },
        },
        include: {
          variant: {
            select: {
              id: true,
              sku: true,
              defaultSalePrice: true,
              walkInPrice: true,
              dealerPrice: true,
              vipDealerPrice: true,
              product: { select: { id: true, name: true, trackIMEI: true, brand: { select: { name: true } } } },
            },
          },
        },
      });
    }

    if (itemBySku) {
      const v = itemBySku.variant;
      const brandName = (v.product as { brand?: { name: string } })?.brand?.name ?? "";
      const fallback = v.defaultSalePrice ?? 0;
      let salePrice = fallback;
      if (customerType === "DEALER") {
        salePrice = v.vipDealerPrice ?? v.dealerPrice ?? fallback;
      } else {
        salePrice = v.walkInPrice ?? fallback;
      }
      const costPrice = itemBySku.purchasePrice;
      const price = Number(salePrice);
      const item: Record<string, unknown> = {
        id: itemBySku.id,
        imei: itemBySku.imei,
        productName: `${v.product.name} — ${v.sku}`,
        model: `${v.product.name} — ${v.sku}`,
        brandName,
        price: showSalePrice ? price : null,
        costPrice: hideCost ? undefined : costPrice,
        variantId: itemBySku.variantId,
        purchasePrice: hideCost ? undefined : costPrice,
      };
      return NextResponse.json({ found: true, type: "barcode", item });
    }

    return NextResponse.json({ error: "Product not found", found: false }, { status: 404 });
  } catch (error) {
    console.error("[POS Lookup]", error);
    return NextResponse.json(
      { error: "Failed to lookup" },
      { status: 500 }
    );
  }
}
