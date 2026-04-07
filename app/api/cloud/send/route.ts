import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/cloud/send?shopId=xxx
 * Sends shop data for pull. For now, returns empty structure.
 * A full implementation would fetch from storage/DB.
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = request.nextUrl.searchParams.get("shopId");
    if (!shopId) {
      return NextResponse.json({ error: "shopId required" }, { status: 400 });
    }
    return NextResponse.json({
      shopId: Number(shopId),
      customers: [],
      suppliers: [],
      pulledAt: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
