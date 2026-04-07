import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getLocalNetworkIPv4 } from "@/lib/lan-access";
import { canCallLanStatusApi } from "@/lib/lan-status-policy";
import { getLanConnectedCount, getLanSessionsList } from "@/lib/lan-sessions";

export const dynamic = "force-dynamic";

/**
 * GET /api/lan/status — LAN URL, QR, WiFi label, session stats (owner/manager).
 */
export async function GET(request: NextRequest) {
  try {
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!canCallLanStatusApi(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const shopId = await requireShopId(request);
    const row = await prisma.systemSettings.findUnique({
      where: { shopId_key: { shopId, key: "system" } },
    });
    const v = (row?.value as Record<string, unknown>) ?? {};
    const lanStaffAccess = v.lanStaffAccess === true;
    const lanWifiName = typeof v.lanWifiName === "string" ? v.lanWifiName : "";

    const port = String(process.env.PORT ?? "3000");
    const hostHeader = request.headers.get("host") || "";
    const hostname = hostHeader.split(":")[0] || "127.0.0.1";
    const localIp = getLocalNetworkIPv4() || hostname;
    const baseUrl = `http://${localIp}:${port}`;
    const connectionUrl = `${baseUrl}/login`;

    let qrDataUrl: string | null = null;
    try {
      qrDataUrl = await QRCode.toDataURL(connectionUrl, { width: 220, margin: 1 });
    } catch {
      qrDataUrl = null;
    }

    return NextResponse.json({
      lanStaffAccess,
      lanWifiName: lanWifiName || null,
      localIp,
      port: parseInt(port, 10) || 3000,
      connectionUrl,
      qrDataUrl,
      connectedDevices: getLanConnectedCount(),
      activeStaff: getLanSessionsList().map((s) => ({
        username: s.username,
        name: s.name,
        role: s.role,
        ip: s.ip,
        lastSeen: s.lastSeen,
      })),
    });
  } catch (e) {
    console.error("[GET /api/lan/status]", e);
    return NextResponse.json({ error: "Failed to load LAN status" }, { status: 500 });
  }
}
