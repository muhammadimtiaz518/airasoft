import { NextRequest, NextResponse } from "next/server";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireValidShopId } from "@/lib/shop-context";
import { findLockedStockAuditForStaff } from "@/lib/staff-forced-audit-query";

export const dynamic = "force-dynamic";

const STAFF_ROLES = new Set(["STAFF", "MANAGER", "CASHIER", "TECHNICIAN", "SALES"]);

/** GET /api/staff/audit-lock — lightweight check for dashboard navigation lock */
export async function GET(request: NextRequest) {
  try {
    const payload = await getPayloadFromRequest(request);
    if (!payload?.shopId || payload.shopId <= 0) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!STAFF_ROLES.has(payload.role)) {
      return NextResponse.json({ locked: false, auditId: null });
    }

    const shopId = await requireValidShopId(request);
    const task = await findLockedStockAuditForStaff(shopId, payload.userId);
    if (!task) {
      return NextResponse.json({ locked: false, auditId: null });
    }
    return NextResponse.json({ locked: true, auditId: task.id });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[GET /api/staff/audit-lock]", error);
    return NextResponse.json({ locked: false, auditId: null });
  }
}
