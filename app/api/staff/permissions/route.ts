import { NextRequest, NextResponse } from "next/server";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireValidShopId } from "@/lib/shop-context";
import { resolveStaffUiPermissions } from "@/lib/staff-ui-permissions";

export const dynamic = "force-dynamic";

/**
 * GET /api/staff/permissions
 * Shop UI visibility flags for the logged-in user (cookie session).
 */
export async function GET(request: NextRequest) {
  try {
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json(null);
    }

    const shopId = await requireValidShopId(request);
    const perms = await resolveStaffUiPermissions(shopId, payload.role);

    return NextResponse.json(perms);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[GET /api/staff/permissions]", error);
    return NextResponse.json({ error: "Failed to load permissions" }, { status: 500 });
  }
}
