import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";

/**
 * GET /api/admin/dashboard
 * Global admin dashboard: total shops, sales, users, subscriptions
 */
export async function GET(request: NextRequest) {
  try {
    await requireSuperAdmin(request);

    const [
      totalShops,
      activeShops,
      totalUsers,
      totalSales,
      totalSubscriptions,
      activeSubscriptions,
      plans,
    ] = await Promise.all([
      prisma.shop.count(),
      prisma.shop.count({ where: { isActive: true } }),
      prisma.user.count(),
      prisma.sale.aggregate({ _sum: { totalAmount: true } }),
      prisma.subscription.count(),
      prisma.subscription.count({ where: { status: "ACTIVE" } }),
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
      totalSales: totalSales._sum.totalAmount ?? 0,
      totalSubscriptions,
      activeSubscriptions,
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
