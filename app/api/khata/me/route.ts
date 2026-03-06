import { NextRequest, NextResponse } from "next/server";
import { getPayloadFromRequest } from "@/lib/auth";

/**
 * GET /api/khata/me
 * Returns whether current user is owner (can access khata).
 */
export async function GET(request: NextRequest) {
  const payload = await getPayloadFromRequest(request);
  const isOwner = payload && (payload.role === "OWNER" || payload.role === "SUPER_ADMIN");
  return NextResponse.json({ canAccess: !!isOwner });
}
