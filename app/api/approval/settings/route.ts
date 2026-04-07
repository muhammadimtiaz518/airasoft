import { NextRequest, NextResponse } from "next/server";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { getApprovalSettings } from "@/lib/approval-settings";

export const dynamic = "force-dynamic";

/** GET /api/approval/settings — shop members (staff POS) read toggles. */
export async function GET(request: NextRequest) {
  try {
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const shopId = await requireShopId(request);
    const s = await getApprovalSettings(shopId);
    return NextResponse.json(s);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[GET /api/approval/settings]", error);
    return NextResponse.json({ error: "Failed to load" }, { status: 500 });
  }
}
