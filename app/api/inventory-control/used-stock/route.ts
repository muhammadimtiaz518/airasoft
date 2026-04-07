import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getPayloadFromRequest } from "@/lib/auth";

// GET /api/inventory-control/used-stock - Model Name, Quantity for print
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const usedInStock = await prisma.usedPhone.groupBy({
      by: ["brand", "model"],
      where: {
        shopId,
        status: { not: "SOLD" },
      },
      _count: { id: true },
    });

    const result = usedInStock.map((u) => ({
      modelName: `${u.brand} ${u.model}`.trim(),
      quantity: u._count.id,
    }));

    return NextResponse.json(result.sort((a, b) => a.modelName.localeCompare(b.modelName)));
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Inventory Control Used Stock]", error);
    return NextResponse.json({ error: "Failed to fetch" }, { status: 500 });
  }
}
