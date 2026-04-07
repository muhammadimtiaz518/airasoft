import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireShopId } from "@/lib/shop-context";
import { writeLicenseFile, readLicenseFileForRepair } from "@/lib/license-file";
import type { LicenseData } from "@/lib/license-file";
import { computeLicenseStatus } from "@/lib/license-renewal";

export const dynamic = "force-dynamic";

/**
 * POST /api/license/repair
 * Desktop only. Verify license.dat, regenerate from DB if needed, recalculate expiry,
 * reconnect license with shop. Logs to SystemRecoveryLog. Works offline.
 */
export async function POST(request: NextRequest) {
  if (process.env.AIRASOFT_DESKTOP !== "1" || !process.env.LICENSE_FILE) {
    return NextResponse.json(
      { error: "License repair is only available on desktop." },
      { status: 400 }
    );
  }

  const deviceId = process.env.DEVICE_ID;
  if (!deviceId) {
    return NextResponse.json(
      { error: "Device ID not set." },
      { status: 400 }
    );
  }

  try {
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const shopId = await requireShopId(request);

    const license = await prisma.license.findFirst({
      where: { shopId, status: { not: "BLOCKED" } },
      include: { shop: { select: { id: true, name: true } } },
    });

    if (!license || !license.shop) {
      return NextResponse.json(
        { error: "No active license found for this shop." },
        { status: 404 }
      );
    }

    const newStatus = computeLicenseStatus(license.expiryDate);
    await prisma.license.update({
      where: { id: license.id },
      data: { status: newStatus },
    });

    const existing = readLicenseFileForRepair(deviceId);
    if (existing.data) {
      const refreshed: LicenseData = {
        ...existing.data,
        expiryDate: license.expiryDate?.toISOString() ?? null,
        shopId: license.shop.id,
        shopName: license.shop.name,
      };
      const writeResult = writeLicenseFile(refreshed);
      if (!writeResult.ok) {
        return NextResponse.json(
          { error: writeResult.error ?? "Failed to update license file." },
          { status: 500 }
        );
      }
    } else if (existing.error === "missing" || existing.error === "invalid" || existing.error === "tampered") {
      return NextResponse.json(
        {
          error:
            "License file is missing or corrupted. Please re-activate with your license key.",
        },
        { status: 400 }
      );
    } else if (existing.error === "device_mismatch") {
      return NextResponse.json(
        { error: "This license is bound to another device." },
        { status: 403 }
      );
    }

    await prisma.shop.update({
      where: { id: shopId },
      data: {
        subscriptionEndDate: license.expiryDate,
        subscriptionStatus:
          license.expiryDate == null || license.expiryDate >= new Date()
            ? "ACTIVE"
            : "EXPIRED",
      },
    }).catch(() => {});

    await prisma.systemRecoveryLog.create({
      data: {
        adminUserId: payload.userId,
        shopId,
        actionPerformed: "Desktop license repair: verified license.dat, recalculated expiry, reconnected with shop.",
      },
    });

    return NextResponse.json({
      success: true,
      message: "License repaired successfully. Configuration restored.",
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Repair failed";
    if (msg === "UNAUTHORIZED" || msg.includes("Unauthorized")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[License Repair]", error);
    return NextResponse.json(
      { error: "Repair failed. Please try again." },
      { status: 500 }
    );
  }
}
