import { NextResponse } from "next/server";
import { getDeviceFingerprint } from "@/lib/device-fingerprint";

export const dynamic = "force-dynamic";

/**
 * GET /api/license/device-id
 * Returns the device fingerprint for activation. Uses DEVICE_ID from env (Electron) or computes strong fingerprint.
 */
export async function GET() {
  let deviceId = process.env.DEVICE_ID;
  if (!deviceId && process.env.AIRASOFT_DESKTOP === "1") {
    deviceId = getDeviceFingerprint();
  }
  if (!deviceId) {
    return NextResponse.json(
      { error: "Device ID not available" },
      { status: 503 }
    );
  }
  return NextResponse.json({ deviceId });
}
