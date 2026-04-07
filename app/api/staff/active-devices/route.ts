import { NextRequest, NextResponse } from "next/server";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireShopId } from "@/lib/shop-context";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import {
  isStaffDevicePresenceClientReady,
  listActiveStaffDevicesForShop,
  pruneStaleStaffDevicePresence,
} from "@/lib/staff-device-presence";

export const dynamic = "force-dynamic";

/** GET /api/staff/active-devices — owner/manager: live staff devices (last ping ≤ 30s). */
export async function GET(request: NextRequest) {
  try {
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const shopId = await requireShopId(request);
    await pruneStaleStaffDevicePresence().catch(() => {});

    const rows = await listActiveStaffDevicesForShop(shopId);
    const devices = rows.map((r) => ({
      userId: r.userId,
      userName: r.user.name?.trim() || r.user.username,
      username: r.user.username,
      role: r.user.role,
      deviceId: r.deviceId,
      device: r.deviceLabel?.trim() || `Device ${r.deviceId.slice(0, 8)}…`,
      ip: r.ip,
      lastActiveAt: r.lastActiveAt.toISOString(),
    }));

    return NextResponse.json({
      count: devices.length,
      devices,
      tracking: {
        dbReady: isStaffDevicePresenceClientReady(),
        hint: isStaffDevicePresenceClientReady()
          ? undefined
          : "Run `npx prisma generate` and `npx prisma migrate deploy` (or `npm run db:generate` for desktop).",
      },
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[GET /api/staff/active-devices]", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
