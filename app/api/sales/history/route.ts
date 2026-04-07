import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { assertStaffUiPermission } from "@/lib/staff-ui-permissions";
import { getPayloadFromRequest } from "@/lib/auth";
import { getEffectiveStaffPosPermissions, posPermissionBypassRole } from "@/lib/staff-pos-permissions";

export const dynamic = "force-dynamic";

/**
 * GET /api/sales/history
 * Minimal list for strict staff: date, total, payment type only.
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const uiErr = await assertStaffUiPermission(request, shopId, "canViewHistory");
    if (uiErr) return uiErr;
    const payload = await getPayloadFromRequest(request);
    if (payload && !posPermissionBypassRole(payload.role)) {
      const eff = await getEffectiveStaffPosPermissions(payload.userId, shopId, payload.role);
      if (!eff.canViewHistory) {
        return NextResponse.json({ error: "History is disabled for your account." }, { status: 403 });
      }
    }

    const sales = await prisma.sale.findMany({
      where: { shopId },
      orderBy: { date: "desc" },
      take: 200,
      select: {
        id: true,
        date: true,
        totalAmount: true,
        paymentMethod: true,
      },
    });

    return NextResponse.json(sales);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[GET /api/sales/history]", error);
    return NextResponse.json({ error: "Failed to load history" }, { status: 500 });
  }
}
