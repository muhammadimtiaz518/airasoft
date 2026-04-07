import { NextRequest, NextResponse } from "next/server";
import { requireShopId } from "@/lib/shop-context";
import { getStaffControls } from "@/lib/staff-controls";

// GET /api/staff/controls - Get staff control flags (for UI)
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const controls = await getStaffControls(shopId);
    return NextResponse.json(controls);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
