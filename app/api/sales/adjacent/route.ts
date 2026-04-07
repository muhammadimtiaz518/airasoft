import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

/**
 * GET /api/sales/adjacent?id=123
 * Returns { prevId: number | null, nextId: number | null } for the given sale id (by id order).
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "id required" }, { status: 400 });
    }
    const currentId = parseInt(id, 10);
    if (Number.isNaN(currentId)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const [prev, next] = await Promise.all([
      prisma.sale.findFirst({
        where: { shopId, id: { lt: currentId } },
        orderBy: { id: "desc" },
        select: { id: true },
      }),
      prisma.sale.findFirst({
        where: { shopId, id: { gt: currentId } },
        orderBy: { id: "asc" },
        select: { id: true },
      }),
    ]);

    return NextResponse.json({
      prevId: prev?.id ?? null,
      nextId: next?.id ?? null,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Sales adjacent]", error);
    return NextResponse.json({ error: "Failed to get adjacent invoices" }, { status: 500 });
  }
}
