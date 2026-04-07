import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireValidShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

const STAFF_ROLES = new Set(["STAFF", "MANAGER", "CASHIER", "TECHNICIAN", "SALES"]);

/**
 * GET /api/staff/me-performance
 * Signed-in staff: today's sales, this calendar month's sales, shop rank by month amount.
 */
export async function GET(request: NextRequest) {
  try {
    const payload = await getPayloadFromRequest(request);
    if (!payload?.shopId || payload.shopId <= 0) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!STAFF_ROLES.has(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const shopId = await requireValidShopId(request);
    const uid = payload.userId;

    const now = new Date();
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const dayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    const [dayAgg, monthSales, allMonthSales] = await Promise.all([
      prisma.sale.aggregate({
        where: { shopId, createdById: uid, date: { gte: dayStart, lte: dayEnd } },
        _sum: { totalAmount: true },
        _count: { id: true },
      }),
      prisma.sale.findMany({
        where: { shopId, createdById: uid, date: { gte: monthStart, lte: monthEnd } },
        select: { totalAmount: true },
      }),
      prisma.sale.findMany({
        where: { shopId, date: { gte: monthStart, lte: monthEnd }, createdById: { not: null } },
        select: { createdById: true, totalAmount: true },
      }),
    ]);

    const myMonthTotal = monthSales.reduce((s, x) => s + x.totalAmount, 0);
    const byStaff = new Map<number, number>();
    for (const s of allMonthSales) {
      const id = s.createdById!;
      byStaff.set(id, (byStaff.get(id) ?? 0) + s.totalAmount);
    }
    const ranked = [...byStaff.entries()].sort((a, b) => b[1] - a[1]);
    const rank = ranked.findIndex(([id]) => id === uid) + 1;
    const totalStaff = ranked.length;

    return NextResponse.json({
      today: {
        amount: dayAgg._sum.totalAmount ?? 0,
        count: dayAgg._count.id,
      },
      month: {
        amount: myMonthTotal,
        count: monthSales.length,
      },
      ranking: {
        place: rank > 0 ? rank : null,
        of: totalStaff,
      },
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[GET /api/staff/me-performance]", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
