import { NextRequest, NextResponse } from "next/server";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireValidShopId } from "@/lib/shop-context";
import { buildStaffMeFeatures } from "@/lib/staff-me-features";

export const dynamic = "force-dynamic";

const STAFF_ME_FEATURES_ROLES = new Set(["STAFF", "MANAGER", "CASHIER", "TECHNICIAN", "SALES"]);

/**
 * GET /api/staff/me/features
 * Mobile staff home grid: [{ key, label, icon, enabled }].
 */
export async function GET(request: NextRequest) {
  try {
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!STAFF_ME_FEATURES_ROLES.has(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const shopId = await requireValidShopId(request);
    const rows = await buildStaffMeFeatures(shopId, payload.userId, payload.role);
    const body = rows.map(({ key, label, icon, enabled, route, badge }) => {
      const o: {
        key: string;
        label: string;
        icon: string;
        enabled: boolean;
        route: string;
        badge?: string;
      } = { key, label, icon, enabled, route };
      if (badge) o.badge = badge;
      return o;
    });
    return NextResponse.json(body);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[GET /api/staff/me/features]", error);
    return NextResponse.json({ error: "Failed to load features" }, { status: 500 });
  }
}
