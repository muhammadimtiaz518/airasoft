import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { canCallLanStatusApi } from "@/lib/lan-status-policy";
import { clearAllLanSessions } from "@/lib/lan-sessions";

export const dynamic = "force-dynamic";

/**
 * POST /api/lan/toggle — enable or disable LAN staff access; clear sessions on disable.
 * Body: { enabled: boolean, lanWifiName?: string }
 */
export async function POST(request: NextRequest) {
  try {
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!canCallLanStatusApi(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const shopId = await requireShopId(request);
    const body = await request.json().catch(() => ({}));
    const enabled = Boolean(body.enabled);
    const lanWifiName =
      typeof body.lanWifiName === "string" ? body.lanWifiName.trim().slice(0, 120) : undefined;

    const existing = await prisma.systemSettings.findUnique({
      where: { shopId_key: { shopId, key: "system" } },
    });
    const prev = (existing?.value as Record<string, unknown>) ?? {};
    const next = {
      ...prev,
      lanStaffAccess: enabled,
      ...(lanWifiName !== undefined ? { lanWifiName } : {}),
    };

    await prisma.systemSettings.upsert({
      where: { shopId_key: { shopId, key: "system" } },
      create: { shopId, key: "system", value: next },
      update: { value: next },
    });

    if (!enabled) {
      clearAllLanSessions();
    }

    return NextResponse.json({ ok: true, lanStaffAccess: enabled });
  } catch (e) {
    console.error("[POST /api/lan/toggle]", e);
    return NextResponse.json({ error: "Failed to update LAN settings" }, { status: 500 });
  }
}
