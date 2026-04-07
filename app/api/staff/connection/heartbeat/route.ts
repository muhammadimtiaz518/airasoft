import { NextRequest, NextResponse } from "next/server";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireShopId } from "@/lib/shop-context";
import { prisma } from "@/lib/prisma";
import { upsertStaffConnection } from "@/lib/staff-connections";

export const dynamic = "force-dynamic";

/** POST /api/staff/connection/heartbeat — mobile staff sends ping every 10s. */
export async function POST(request: NextRequest) {
  try {
    const payload = await getPayloadFromRequest(request);
    if (!payload) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const shopId = await requireShopId(request);
    const user = await prisma.user.findFirst({
      where: { id: payload.userId, shopId },
      select: { id: true, username: true, name: true, role: true },
    });
    if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    upsertStaffConnection({
      shopId,
      userId: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
    });

    return NextResponse.json({ ok: true, status: "ONLINE", lastSeen: Date.now() });
  } catch (error) {
    console.error("[POST /api/staff/connection/heartbeat]", error);
    return NextResponse.json({ error: "Failed heartbeat" }, { status: 500 });
  }
}
