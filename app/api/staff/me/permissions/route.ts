import { NextRequest, NextResponse } from "next/server";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireValidShopId } from "@/lib/shop-context";
import { getEffectiveStaffPosPermissions } from "@/lib/staff-pos-permissions";
import { staffPosPermissionsToMeResponse } from "@/lib/staff-me-permissions-response";

export const dynamic = "force-dynamic";

/**
 * GET /api/staff/me/permissions
 * Per-user POS permissions (merged with shop toggles) for the logged-in user.
 * Includes canViewPrice (alias of canViewCostPrice) for mobile clients.
 */
export async function GET(request: NextRequest) {
  try {
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const shopId = await requireValidShopId(request);
    const perms = await getEffectiveStaffPosPermissions(payload.userId, shopId, payload.role);
    return NextResponse.json(staffPosPermissionsToMeResponse(perms));
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[GET /api/staff/me/permissions]", error);
    return NextResponse.json({ error: "Failed to load permissions" }, { status: 500 });
  }
}
