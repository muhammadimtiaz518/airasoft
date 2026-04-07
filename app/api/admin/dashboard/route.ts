import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/dashboard
 * System admin dashboard: licensing, shop/user controls, monitoring, security.
 */
export async function GET(request: NextRequest) {
  try {
    await requireSuperAdmin(request);

    const [
      totalShops,
      activeShops,
      totalUsers,
      blockedUsers,
      totalSubscriptions,
      activeSubscriptions,
      expiredSubscriptions,
      activeLicenses,
      expiredLicenses,
      logsLast24h,
      plans,
    ] = await Promise.all([
      prisma.shop.count(),
      prisma.shop.count({ where: { isActive: true } }),
      prisma.user.count(),
      prisma.user.count({ where: { status: "INACTIVE" } }),
      prisma.subscription.count(),
      prisma.subscription.count({ where: { status: "ACTIVE" } }),
      prisma.subscription.count({ where: { status: "EXPIRED" } }),
      prisma.license.count({ where: { status: "ACTIVE" } }),
      prisma.license.count({ where: { status: "EXPIRED" } }),
      prisma.activityLog.count({
        where: { createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
      }),
      prisma.subscriptionPlan.findMany({ orderBy: { id: "asc" } }),
    ]);

    const systemHealth = {
      database: "ok",
      status: "healthy",
      lastChecked: new Date().toISOString(),
    };

    return NextResponse.json({
      totalShops,
      activeShops,
      totalUsers,
      blockedUsers,
      totalSubscriptions,
      activeSubscriptions,
      expiredSubscriptions,
      activeLicenses,
      expiredLicenses,
      onlineShops: activeShops,
      logsLast24h,
      plans,
      systemHealth,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Admin Dashboard]", error);
    return NextResponse.json(
      { error: "Failed to fetch dashboard" },
      { status: 500 }
    );
  }
}
