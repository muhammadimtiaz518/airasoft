import { NextRequest, NextResponse } from "next/server";
import { requireShopId } from "@/lib/shop-context";
import { getEnabledFeatureCodes } from "@/lib/shop-features";

export const dynamic = "force-dynamic";

/**
 * GET /api/features
 * Returns enabled feature codes for the current shop (for menu filtering and UI).
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const enabled = await getEnabledFeatureCodes(shopId);
    return NextResponse.json({ enabled: Array.from(enabled) });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
