import { NextRequest, NextResponse } from "next/server";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireShopId } from "@/lib/shop-context";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getStaffConnections } from "@/lib/staff-connections";

export const dynamic = "force-dynamic";

/** GET /api/staff/connection — admin/manager staff connection list. */
export async function GET(request: NextRequest) {
  try {
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const shopId = await requireShopId(request);
    const rows = getStaffConnections(shopId);
    return NextResponse.json({ connections: rows });
  } catch (error) {
    console.error("[GET /api/staff/connection]", error);
    return NextResponse.json({ error: "Failed to fetch connections" }, { status: 500 });
  }
}
