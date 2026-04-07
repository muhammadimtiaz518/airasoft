import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

/**
 * GET /api/audit/missing-alert
 * Returns true if any audit record has missing phones (for dashboard alert).
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const days = Math.min(90, Math.max(1, parseInt(searchParams.get("days") || "7", 10)));
    const since = new Date();
    since.setDate(since.getDate() - days);
    since.setHours(0, 0, 0, 0);

    const count = await prisma.stockAuditRecord.count({
      where: {
        shopId,
        missingCount: { gt: 0 },
        createdAt: { gte: since },
      },
    });

    return NextResponse.json({ hasMissing: count > 0, count });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Audit Missing Alert]", error);
    return NextResponse.json({ error: "Failed to check" }, { status: 500 });
  }
}
