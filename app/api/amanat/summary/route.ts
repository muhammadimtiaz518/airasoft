import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOwnerOrManager } from "@/lib/staff-security";

export const dynamic = "force-dynamic";

/**
 * GET /api/amanat/summary
 * Totals for dashboard: total active amanat amount, count of customers with active amanat.
 */
export async function GET(request: NextRequest) {
  try {
    const { shopId } = await requireOwnerOrManager(request);

    const whereActive = { shopId, status: "active" as const };

    const [sumResult, recordCount] = await Promise.all([
      prisma.amanat.aggregate({
        where: whereActive,
        _sum: { amount: true },
      }),
      prisma.amanat.count({
        where: whereActive,
      }),
    ]);

    const totalAmount = sumResult._sum.amount ?? 0;

    return NextResponse.json({
      totalAmount,
      recordCount,
    });
  } catch (e) {
    if ((e as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((e as Error).message === "FORBIDDEN_KHATA") {
      return NextResponse.json({ error: "Khata is only available to owner and manager" }, { status: 403 });
    }
    console.error("[Amanat Summary GET]", e);
    return NextResponse.json({ error: (e as Error).message || "Failed" }, { status: 500 });
  }
}
