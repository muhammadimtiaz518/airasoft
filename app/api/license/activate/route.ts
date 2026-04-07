import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizeLicenseKey, isValidLicenseKeyFormat } from "@/lib/license-key";

export const dynamic = "force-dynamic";

/**
 * POST /api/license/activate
 * Called by desktop POS to activate a license. No auth required (license key is the auth).
 * Body: { licenseKey, deviceId, deviceInfo? }
 * - If license is PENDING and deviceId not set: bind device, set ACTIVE, return shop/plan/expiry.
 * - If license already has different deviceId: return 403 "This license is already activated on another device. Please purchase a new license."
 * - If same deviceId: return current activation info (re-activation ok).
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const { licenseKey: rawKey, deviceId, deviceInfo } = body;

    const licenseKey = normalizeLicenseKey(rawKey ?? "");
    if (!licenseKey || !isValidLicenseKeyFormat(licenseKey)) {
      return NextResponse.json(
        { error: "Invalid license key format. Use AIR-XXXX-XXXX-XXXX" },
        { status: 400 }
      );
    }

    if (!deviceId || typeof deviceId !== "string" || deviceId.length < 8) {
      return NextResponse.json(
        { error: "Valid device ID is required" },
        { status: 400 }
      );
    }

    const license = await prisma.license.findUnique({
      where: { licenseKey },
      include: {
        shop: { select: { id: true, name: true } },
      },
    });

    if (!license) {
      return NextResponse.json({ error: "License key not found" }, { status: 404 });
    }

    if (license.status === "BLOCKED") {
      return NextResponse.json(
        { error: "This license has been disabled. Please contact the administrator." },
        { status: 403 }
      );
    }

    if (license.status === "EXPIRED") {
      return NextResponse.json(
        { error: "This license has expired. Please contact the administrator." },
        { status: 403 }
      );
    }

    if (license.deviceId != null && license.deviceId !== deviceId) {
      return NextResponse.json(
        {
          error:
            "This license is already activated on another device. Please purchase a new license.",
        },
        { status: 403 }
      );
    }

    const now = new Date();
    const isNewActivation = license.deviceId == null;

    if (isNewActivation) {
      await prisma.license.update({
        where: { id: license.id },
        data: {
          deviceId,
          activationDate: now,
          status: "ACTIVE",
          activated: true,
          // expiryDate already set on generation; keep as is for lifetime (null)
        },
      });
      if (license.shopId != null) {
        await prisma.shop.update({
          where: { id: license.shopId },
          data: { isActive: true },
        });
      }
    }

    const shop = license.shop;
    if (!shop) {
      return NextResponse.json(
        { error: "License is not assigned to a shop. Please contact the administrator." },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      shopId: shop.id,
      shopName: shop.name,
      planId: 0,
      planName: "Standard",
      expiryDate: license.expiryDate?.toISOString() ?? null,
      activationDate: (isNewActivation ? now : license.activationDate)?.toISOString() ?? null,
    });
  } catch (error) {
    console.error("[License Activate]", error);
    return NextResponse.json(
      { error: "Activation failed. Please try again." },
      { status: 500 }
    );
  }
}
