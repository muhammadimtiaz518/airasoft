/*
 * Airasoft Khata System
 * Status: LOCKED MODULE
 * Version: v1.0
 *
 * This module is finalized and should not be modified unless fixing bugs.
 * Do not change database schema or core logic without version upgrade.
 */
import { NextRequest, NextResponse } from "next/server";
import { getPayloadFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * GET /api/khata/me
 * Returns whether current user is owner (can access khata).
 */
export async function GET(request: NextRequest) {
  const payload = await getPayloadFromRequest(request);
  const isOwner = payload && (payload.role === "OWNER" || payload.role === "SHOP_ADMIN");
  return NextResponse.json({ canAccess: !!isOwner });
}
