import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { writeLicenseFile } from "@/lib/license-file";
import type { LicenseData } from "@/lib/license-file";

export const dynamic = "force-dynamic";

/**
 * POST /api/license/save
 * Save activation data to license.dat (desktop only). Called after successful activation.
 * On web (not desktop) returns 200 with skipped: true so the client does not treat it as an error.
 * Body: { licenseKey, deviceId, expiryDate, shopId, shopName, planId?, planName?, activationDate, databaseEncryptionKey? }
 */
export async function POST(request: NextRequest) {
  if (!process.env.AIRASOFT_DESKTOP || !process.env.LICENSE_FILE) {
    return NextResponse.json({ success: true, skipped: true, reason: "web" });
  }

  const deviceId = process.env.DEVICE_ID;
  if (!deviceId) {
    return NextResponse.json(
      { error: "Device ID not set" },
      { status: 400 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const {
      licenseKey,
      expiryDate,
      shopId,
      shopName,
      planId,
      planName,
      activationDate,
      databaseEncryptionKey: existingDbKey,
    } = body;

    if (!licenseKey || !shopId || !shopName || !activationDate) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const databaseEncryptionKey =
      typeof existingDbKey === "string" && existingDbKey.length > 0
        ? existingDbKey
        : crypto.randomBytes(32).toString("base64");

    const data: LicenseData = {
      licenseKey: String(licenseKey).trim(),
      deviceId,
      expiryDate: expiryDate ?? null,
      shopId: Number(shopId),
      shopName: String(shopName),
      planId: planId != null ? Number(planId) : 0,
      planName: planName != null ? String(planName) : "Standard",
      activationDate: String(activationDate),
      databaseEncryptionKey,
    };

    const result = writeLicenseFile(data);
    if (!result.ok) {
      return NextResponse.json({ error: result.error ?? "Save failed" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[License Save]", error);
    return NextResponse.json({ error: "Save failed" }, { status: 500 });
  }
}
