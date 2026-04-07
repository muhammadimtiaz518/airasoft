import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPayloadFromRequest, getShopIdFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * GET /api/shop/license-status
 * Returns license status for the current shop (web). Used to gate POS/dashboard:
 * POS allowed only if activated === true, status === ACTIVE, and expiryDate > today (or null).
 */
export async function GET(request: NextRequest) {
  try {
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ activated: false, valid: false, reason: "unauthorized" }, { status: 401 });
    }
    const shopId = await getShopIdFromRequest(request);
    const effectiveShopId = shopId ?? payload.shopId;
    if (!effectiveShopId) {
      return NextResponse.json({ activated: false, valid: false, reason: "no_shop" }, { status: 403 });
    }

    const shopRow = await prisma.shop.findUnique({
      where: { id: effectiveShopId },
      select: { isDemo: true },
    });
    if (shopRow?.isDemo) {
      return NextResponse.json({
        activated: true,
        valid: true,
        status: "ACTIVE",
        expiryDate: null,
        reason: undefined,
        isDemo: true,
      });
    }

    const license = await prisma.license.findFirst({
      where: { shopId: effectiveShopId },
      orderBy: { createdAt: "desc" },
    });

    if (!license) {
      return NextResponse.json({
        activated: false,
        valid: false,
        status: null,
        expiryDate: null,
        reason: "no_license",
      });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expired = license.expiryDate != null && new Date(license.expiryDate) < today;
    const valid =
      license.activated === true &&
      license.status === "ACTIVE" &&
      !expired;

    return NextResponse.json({
      activated: license.activated,
      valid,
      status: license.status,
      expiryDate: license.expiryDate?.toISOString() ?? null,
      reason: valid ? undefined : !license.activated ? "not_activated" : license.status !== "ACTIVE" ? "inactive" : "expired",
    });
  } catch (error) {
    console.error("[GET /api/shop/license-status]", error);
    return NextResponse.json({ activated: false, valid: false, reason: "error" }, { status: 500 });
  }
}
