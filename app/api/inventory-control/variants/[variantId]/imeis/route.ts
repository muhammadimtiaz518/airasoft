import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getPayloadFromRequest } from "@/lib/auth";

// GET /api/inventory-control/variants/[variantId]/imeis - IMEI list for mismatch investigation
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ variantId: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const variantId = parseInt((await params).variantId, 10);
    if (isNaN(variantId)) {
      return NextResponse.json({ error: "Invalid variantId" }, { status: 400 });
    }

    const items = await prisma.inventoryItem.findMany({
      where: {
        shopId,
        variantId,
        status: "IN_STOCK",
      },
      select: { id: true, imei: true, purchasePrice: true },
      orderBy: { id: "asc" },
    });

    return NextResponse.json(items);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Inventory Control IMEIs]", error);
    return NextResponse.json({ error: "Failed to fetch" }, { status: 500 });
  }
}
