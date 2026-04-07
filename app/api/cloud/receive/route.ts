import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * POST /api/cloud/receive
 * Receives pushed data from another instance. For now, just acknowledges.
 * A full implementation would store to DB or forward to central storage.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body || !body.shopId) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }
    return NextResponse.json({
      success: true,
      receivedAt: new Date().toISOString(),
      shopId: body.shopId,
    });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
