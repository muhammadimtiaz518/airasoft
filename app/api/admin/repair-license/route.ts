import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";
import { computeLicenseStatus } from "@/lib/license-renewal";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/repair-license
 * Admin (super admin) repair: verify license records, recalculate expiry status,
 * reconnect license with shop, rebuild consistency. Logs to SystemRecoveryLog.
 * Works offline with Prisma/SQLite.
 */
export async function POST(request: NextRequest) {
  try {
    const payload = await requireSuperAdmin(request);
    const adminUserId = payload.userId;

    const licenses = await prisma.license.findMany({
      where: { status: { not: "BLOCKED" } },
      include: { shop: { select: { id: true, name: true } } },
    });

    let repaired = 0;
    for (const lic of licenses) {
      const newStatus = computeLicenseStatus(lic.expiryDate);
      if (newStatus !== lic.status) {
        await prisma.license.update({
          where: { id: lic.id },
          data: { status: newStatus },
        });
        repaired++;
      }
      if (lic.shopId != null && lic.shop) {
        const subEnd = lic.expiryDate;
        const subStatus =
          subEnd == null ? "ACTIVE" : subEnd < new Date() ? "EXPIRED" : "ACTIVE";
        await prisma.shop.update({
          where: { id: lic.shopId },
          data: {
            subscriptionEndDate: subEnd,
            subscriptionStatus: subStatus,
          },
        }).catch(() => {});
      }
    }

    const actionPerformed =
      repaired > 0
        ? `License system repair: recalculated status for ${repaired} license(s), synced shop subscription dates.`
        : "License system repair: verified license records, no status changes needed.";

    await prisma.systemRecoveryLog.create({
      data: {
        adminUserId,
        actionPerformed,
      },
    });

    return NextResponse.json({
      success: true,
      message: "License system repaired successfully.",
      licensesChecked: licenses.length,
      statusUpdates: repaired,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Admin Repair License]", error);
    return NextResponse.json(
      { error: "Repair failed. Please try again." },
      { status: 500 }
    );
  }
}
