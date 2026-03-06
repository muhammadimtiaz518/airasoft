import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";

/** GET - List stock transfers (for current shop as from or to) */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    const isOwner = payload && ["OWNER", "SUPER_ADMIN", "SHOP_ADMIN"].includes(payload.role);

    const where = isOwner
      ? { OR: [{ fromShopId: shopId }, { toShopId: shopId }] }
      : { OR: [{ fromShopId: shopId }, { toShopId: shopId }] };

    const transfers = await prisma.stockTransfer.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        fromShop: { select: { id: true, name: true } },
        toShop: { select: { id: true, name: true } },
        lines: true,
      },
      take: 50,
    });

    return NextResponse.json(transfers);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Stock Transfer GET]", error);
    return NextResponse.json({ error: "Failed to fetch transfers" }, { status: 500 });
  }
}

/** POST - Create stock transfer */
export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !["OWNER", "MANAGER", "SUPER_ADMIN", "SHOP_ADMIN"].includes(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { fromShopId, toShopId, lines } = body;

    if (!fromShopId || !toShopId || !Array.isArray(lines)) {
      return NextResponse.json(
        { error: "fromShopId, toShopId, and lines (array) required" },
        { status: 400 }
      );
    }

    const from = Number(fromShopId);
    const to = Number(toShopId);
    if (from === to) {
      return NextResponse.json({ error: "From and to shop must be different" }, { status: 400 });
    }

    const canTransfer = from === shopId || payload.role === "SUPER_ADMIN" || payload.role === "SHOP_ADMIN";
    if (!canTransfer) {
      return NextResponse.json({ error: "You can only initiate transfers from your shop" }, { status: 403 });
    }

    const shops = await prisma.shop.findMany({
      where: { id: { in: [from, to] }, isActive: true },
      select: { id: true },
    });
    if (shops.length !== 2) {
      return NextResponse.json({ error: "Invalid shop IDs" }, { status: 400 });
    }

    const transfer = await prisma.$transaction(async (tx) => {
      const t = await tx.stockTransfer.create({
        data: {
          fromShopId: from,
          toShopId: to,
          status: "PENDING",
          createdById: payload.userId,
        },
      });

      for (const line of lines as { inventoryItemId?: number; accessoryProductId?: number; quantity?: number; variantId?: number }[]) {
        if (line.inventoryItemId && line.inventoryItemId > 0) {
          const item = await tx.inventoryItem.findFirst({
            where: { id: line.inventoryItemId, shopId: from, status: "IN_STOCK" },
            include: { variant: true },
          });
          if (!item) throw new Error(`Inventory item ${line.inventoryItemId} not found or not in stock`);
          await tx.stockTransferLine.create({
            data: {
              transferId: t.id,
              inventoryItemId: item.id,
              variantId: item.variantId,
              quantity: 1,
            },
          });
        } else if (line.accessoryProductId && line.quantity) {
          const acc = await tx.accessoryProduct.findFirst({
            where: { id: line.accessoryProductId, shopId: from },
          });
          if (!acc || acc.stockQuantity < (line.quantity || 0)) {
            throw new Error(`Accessory ${line.accessoryProductId} insufficient stock`);
          }
          await tx.stockTransferLine.create({
            data: {
              transferId: t.id,
              accessoryProductId: line.accessoryProductId,
              quantity: line.quantity,
              variantId: null,
            },
          });
        }
      }

      return tx.stockTransfer.findUnique({
        where: { id: t.id },
        include: {
          fromShop: { select: { name: true } },
          toShop: { select: { name: true } },
          lines: true,
        },
      });
    });

    return NextResponse.json(transfer);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Stock Transfer POST]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create transfer" },
      { status: 500 }
    );
  }
}
