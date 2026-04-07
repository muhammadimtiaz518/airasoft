import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isLocal } from "@/lib/app-mode";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

/** GET: return pending sync queue items for this shop (local mode only). */
export async function GET(request: NextRequest) {
  if (!isLocal()) {
    return NextResponse.json({ error: "Queue only in local mode" }, { status: 400 });
  }
  try {
    const shopId = await requireShopId(request);
    const pending = await prisma.syncQueue.findMany({
      where: { shopId, syncedAt: null },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json(
      pending.map((p) => ({
        entityType: p.entityType,
        entityId: String(p.entityId),
        action: p.action,
        payload: p.payload as Record<string, unknown>,
        id: p.id,
      }))
    );
  } catch (e) {
    if ((e as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to fetch queue" }, { status: 500 });
  }
}

/** POST: mark queue items as synced (by ids). Body: { ids: number[] } */
export async function POST(request: NextRequest) {
  if (!isLocal()) {
    return NextResponse.json({ error: "Queue only in local mode" }, { status: 400 });
  }
  try {
    const shopId = await requireShopId(request);
    const body = await request.json().catch(() => ({}));
    const ids = Array.isArray(body.ids) ? body.ids.map(Number) : [];
    if (ids.length === 0) return NextResponse.json({ updated: 0 });
    await prisma.syncQueue.updateMany({
      where: { shopId, id: { in: ids }, syncedAt: null },
      data: { syncedAt: new Date() },
    });
    return NextResponse.json({ updated: ids.length });
  } catch (e) {
    if ((e as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to ack queue" }, { status: 500 });
  }
}
