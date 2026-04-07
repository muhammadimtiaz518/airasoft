import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { requireFeature } from "@/lib/shop-features";

export const dynamic = "force-dynamic";

const SYNC_ACTION = "OFFLINE_POS_SYNC";

/**
 * GET /api/staff/[id]/sync-logs
 * Admin: recent offline POS sync attempts for a staff user.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const featureErr = await requireFeature(shopId, "STAFF_MANAGEMENT");
    if (featureErr) return featureErr;
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const id = parseInt((await params).id, 10);
    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const member = await prisma.user.findFirst({
      where: { id, shopId },
      select: { id: true },
    });
    if (!member) {
      return NextResponse.json({ error: "Staff not found" }, { status: 404 });
    }

    const rows = await prisma.activityLog.findMany({
      where: {
        shopId,
        userId: id,
        action: SYNC_ACTION,
        module: "POS",
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        details: true,
        createdAt: true,
      },
    });

    const logs = rows.map((r) => {
      let parsed: Record<string, unknown> = {};
      try {
        if (r.details) parsed = JSON.parse(r.details) as Record<string, unknown>;
      } catch {
        parsed = { raw: r.details };
      }
      return {
        id: r.id,
        createdAt: r.createdAt,
        offlineLocalId: typeof parsed.offlineLocalId === "string" ? parsed.offlineLocalId : null,
        saleId: typeof parsed.saleId === "number" ? parsed.saleId : null,
        ok: parsed.ok === true,
        error: typeof parsed.error === "string" ? parsed.error : null,
      };
    });

    return NextResponse.json({ logs });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[GET sync-logs]", error);
    return NextResponse.json({ error: "Failed to load sync logs" }, { status: 500 });
  }
}
