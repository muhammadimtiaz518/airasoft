import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

/**
 * GET /api/dashboard/top-staff
 * Staff performance: total sales amount and number of sales (this month).
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0, 23, 59, 59);

    const sales = await prisma.sale.findMany({
      where: {
        shopId,
        date: { gte: monthStart, lte: monthEnd },
        createdById: { not: null },
      },
      include: {
        createdBy: { select: { id: true, name: true, username: true } },
        lines: { where: { isReturned: false } },
      },
    });

    const byStaff = new Map<
      number,
      { staffId: number; name: string; salesAmount: number; salesCount: number }
    >();

    for (const sale of sales) {
      const uid = sale.createdById!;
      const user = sale.createdBy!;
      const name = user.name || user.username || "Unknown";

      if (!byStaff.has(uid)) {
        byStaff.set(uid, {
          staffId: uid,
          name,
          salesAmount: 0,
          salesCount: 0,
        });
      }
      const row = byStaff.get(uid)!;
      row.salesAmount += sale.totalAmount;
      row.salesCount += 1;
    }

    const result = Array.from(byStaff.values())
      .sort((a, b) => b.salesAmount - a.salesAmount)
      .slice(0, 10);

    return NextResponse.json(result);
  } catch (error) {
    console.error("[Dashboard Top Staff]", error);
    return NextResponse.json(
      { error: "Failed to fetch top staff" },
      { status: 500 }
    );
  }
}
