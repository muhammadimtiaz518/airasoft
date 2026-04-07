import { NextRequest, NextResponse } from "next/server";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireShopId } from "@/lib/shop-context";
import { prisma } from "@/lib/prisma";
import {
  normalizeClientDeviceId,
  pruneStaleStaffDevicePresence,
  upsertStaffDevicePresenceFromRequest,
} from "@/lib/staff-device-presence";

export const dynamic = "force-dynamic";

/** POST /api/staff/ping — staff device heartbeat (~10s). Body: { deviceId, deviceLabel? } */
export async function POST(request: NextRequest) {
  try {
    const payload = await getPayloadFromRequest(request);
    if (!payload) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const shopId = await requireShopId(request);
    const user = await prisma.user.findFirst({
      where: { id: payload.userId, shopId },
      select: { id: true, role: true },
    });
    if (!user) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const deviceId = normalizeClientDeviceId(body?.deviceId);
    if (!deviceId) {
      return NextResponse.json({ error: "deviceId required (min 4 chars)" }, { status: 400 });
    }
    const deviceLabel = body?.deviceLabel != null ? String(body.deviceLabel) : null;

    await pruneStaleStaffDevicePresence().catch(() => {});
    await upsertStaffDevicePresenceFromRequest(
      request,
      shopId,
      user.id,
      user.role,
      deviceId,
      deviceLabel
    );

    return NextResponse.json({ ok: true, lastActiveAt: new Date().toISOString() });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[POST /api/staff/ping]", error);
    return NextResponse.json({ error: "Ping failed" }, { status: 500 });
  }
}
