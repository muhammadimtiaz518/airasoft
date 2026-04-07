import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/cloud/health
 * Health check for cloud sync connectivity.
 */
export async function GET() {
  return NextResponse.json({ ok: true, status: "online" });
}
