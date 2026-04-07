import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { computeLicenseStatus, daysUntilExpiry } from "@/lib/license-renewal";

export const dynamic = "force-dynamic";

/**
 * GET /api/dashboard/license
 * Returns current shop's license: status, expiryDate, daysRemaining, renewedAt (for "extended" notification).
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);

    const shopRow = await prisma.shop.findUnique({
      where: { id: shopId },
      select: { isDemo: true },
    });
    if (shopRow?.isDemo) {
      return NextResponse.json({
        status: "ACTIVE",
        expiryDate: null,
        daysRemaining: null,
        renewedAt: null,
        isLifetime: true,
        isDemo: true,
      });
    }

    const license = await prisma.license.findFirst({
      where: { shopId, status: { not: "BLOCKED" } },
      orderBy: { createdAt: "desc" },
    });

    if (!license) {
      return NextResponse.json({
        status: null,
        expiryDate: null,
        daysRemaining: null,
        renewedAt: null,
        isLifetime: false,
      });
    }

    const status = computeLicenseStatus(license.expiryDate);
    const days = daysUntilExpiry(license.expiryDate);

    return NextResponse.json({
      status,
      expiryDate: license.expiryDate?.toISOString() ?? null,
      daysRemaining: days,
      renewedAt: license.renewedAt?.toISOString() ?? null,
      isLifetime: license.expiryDate == null,
    });
  } catch {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }
}
