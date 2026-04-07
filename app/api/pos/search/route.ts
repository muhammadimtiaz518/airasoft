import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getStaffSettings } from "@/lib/staff-settings";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwner } from "@/lib/staff-security";
import { assertStaffUiPermission, staffMayViewCostPrice } from "@/lib/staff-ui-permissions";

export const dynamic = "force-dynamic";

const IMEI_REGEX = /^[0-9]{15}$/;

/**
 * GET /api/pos/search?q=iphone&customerType=WALK_IN
 * Unified search: IMEI, phone model, accessory name.
 * Returns { results: [{ type, item, ... }] }
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const uiSellErr = await assertStaffUiPermission(request, shopId, "canSell");
    if (uiSellErr) return uiSellErr;
    const payload = await getPayloadFromRequest(request);
    const staffSettings = await getStaffSettings(shopId);
    const mayViewCost = await staffMayViewCostPrice(request, shopId);
    const showSalePrice = isOwner(payload?.role) || staffSettings.allowStaffViewSalePrice;

    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();
    const customerType = (searchParams.get("customerType") || "WALK_IN").toUpperCase();

    if (!q) {
      return NextResponse.json({ results: [] });
    }

    const results: Array<{
      type: "imei" | "phone" | "accessory";
      item: Record<string, unknown>;
      label?: string;
    }> = [];

    // 1. IMEI lookup (15 digits)
    if (IMEI_REGEX.test(q)) {
      const itemInStock = await prisma.inventoryItem.findFirst({
        where: { shopId, imei: q, status: "IN_STOCK" },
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
        const salePrice =
          customerType === "DEALER"
            ? (v.vipDealerPrice ?? v.dealerPrice ?? fallback)
            : (v.walkInPrice ?? fallback);
        const brandName = (v.product as { brand?: { name: string } })?.brand?.name ?? "";
        results.push({
          type: "imei",
          item: {
            id: itemInStock.id,
            imei: itemInStock.imei,
            productName: `${v.product.name} — ${v.sku}`,
            model: `${v.product.name} — ${v.sku}`,
            brandName,
            price: showSalePrice ? Number(salePrice) : null,
            costPrice: mayViewCost ? itemInStock.purchasePrice : undefined,
            variantId: itemInStock.variantId,
            inventoryId: itemInStock.id,
          },
          label: `📱 ${v.product.name} — ${v.sku} (IMEI)`,
        });
      }
      return NextResponse.json({ results });
    }

    // 2. Search phones (product name, variant sku)
    const phones = await prisma.inventoryItem.findMany({
      where: {
        shopId,
        status: "IN_STOCK",
        OR: [
          { variant: { product: { name: { contains: q, mode: "insensitive" } } } },
          { variant: { sku: { contains: q, mode: "insensitive" } } },
        ],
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
            product: { select: { id: true, name: true, brand: { select: { name: true } } } },
          },
        },
      },
      take: 8,
    });

    for (const inv of phones) {
      const v = inv.variant;
      const fallback = v.defaultSalePrice ?? 0;
      const salePrice =
        customerType === "DEALER"
          ? (v.vipDealerPrice ?? v.dealerPrice ?? fallback)
          : (v.walkInPrice ?? fallback);
      const brandName = (v.product as { brand?: { name: string } })?.brand?.name ?? "";
      results.push({
        type: "phone",
        item: {
          id: inv.id,
          imei: inv.imei,
          productName: `${v.product.name} — ${v.sku}`,
          model: `${v.product.name} — ${v.sku}`,
          brandName,
          price: showSalePrice ? Number(salePrice) : null,
          costPrice: mayViewCost ? inv.purchasePrice : undefined,
          variantId: inv.variantId,
          inventoryId: inv.id,
        },
        label: `📱 ${v.product.name} — ${v.sku} (IMEI)`,
      });
    }

    // 3. Search accessories
    const accessories = await prisma.accessoryProduct.findMany({
      where: {
        shopId,
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { category: { name: { contains: q, mode: "insensitive" } } },
        ],
        stockQuantity: { gt: 0 },
      },
      include: { category: { select: { name: true } } },
      take: 8,
    });

    for (const acc of accessories) {
      results.push({
        type: "accessory",
        item: {
          id: acc.id,
          name: acc.name,
          salePrice: acc.salePrice,
          ...(mayViewCost ? { purchasePrice: acc.purchasePrice } : {}),
          stockQuantity: acc.stockQuantity,
        },
        label: `🔌 ${acc.name}`,
      });
    }

    return NextResponse.json({ results });
  } catch (error) {
    console.error("[POS Search]", error);
    return NextResponse.json({ results: [] });
  }
}
