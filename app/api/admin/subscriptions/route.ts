import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";
import { daysUntilExpiry } from "@/lib/subscription";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/subscriptions
 * List all shops with plan and subscription dates (overview table).
 */
export async function GET(request: NextRequest) {
  try {
    await requireSuperAdmin(request);

    const shops = await prisma.shop.findMany({
      orderBy: { name: "asc" },
      include: {
        owner: { select: { id: true, username: true, name: true } },
      },
    });

    const rows = shops.map((s) => {
      const days = daysUntilExpiry(s);
      return {
        id: s.id,
        name: s.name,
        ownerName: s.ownerName ?? s.owner?.name ?? s.owner?.username ?? "—",
        subscriptionStartDate: s.subscriptionStartDate,
        subscriptionEndDate: s.subscriptionEndDate,
        subscriptionStatus: s.subscriptionStatus ?? "—",
        isActive: s.isActive,
        daysRemaining: days,
        warning: days != null && days <= 7 && days >= 0,
      };
    });

    return NextResponse.json(rows);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Admin Subscriptions GET]", error);
    return NextResponse.json({ error: "Failed to fetch subscriptions" }, { status: 500 });
  }
}
