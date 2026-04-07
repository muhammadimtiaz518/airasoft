import { NextResponse } from "next/server";
import { readLicenseFile } from "@/lib/license-file";

export const dynamic = "force-dynamic";

/**
 * GET /api/license/status
 * Returns activation status for desktop. Used by LicenseGate before loading POS/dashboard.
 * Verifies: license.dat integrity, device fingerprint match, license expiry, clock rollback.
 * Uses LICENSE_FILE and DEVICE_ID from env (set by Electron).
 */
export async function GET() {
  const deviceId = process.env.DEVICE_ID;
  if (!process.env.AIRASOFT_DESKTOP || !deviceId) {
    return NextResponse.json({ required: false, activated: true });
  }

  const result = readLicenseFile(deviceId);
  if (result.data) {
    return NextResponse.json({
      required: true,
      activated: true,
      shopId: result.data.shopId,
      shopName: result.data.shopName,
      planId: result.data.planId,
      planName: result.data.planName,
      expiryDate: result.data.expiryDate,
      isLifetime: !result.data.expiryDate,
    });
  }

  return NextResponse.json({
    required: true,
    activated: false,
    error: result.error ?? "missing",
  });
}
