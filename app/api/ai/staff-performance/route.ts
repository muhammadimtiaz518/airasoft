import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

/**
 * GET /api/ai/staff-performance
 * Sales per staff, profit per staff, attendance score. Returns ranking.
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const days = Math.min(90, Math.max(7, parseInt(searchParams.get("days") || "30", 10)));

    const since = new Date();
    since.setDate(since.getDate() - days);
    since.setHours(0, 0, 0, 0);

    const sales = await prisma.sale.findMany({
      where: {
        shopId,
        date: { gte: since },
        createdById: { not: null },
      },
      include: {
        createdBy: { select: { id: true, username: true, name: true, role: true } },
        lines: { where: { isReturned: false } },
      },
    });

    const byStaff = new Map<
      number,
      { staffId: number; staffName: string; salesAmount: number; profitGenerated: number; invoicesCreated: number }
    >();

    for (const sale of sales) {
      const uid = sale.createdById!;
      const user = sale.createdBy!;
      if (!byStaff.has(uid)) {
        byStaff.set(uid, {
          staffId: uid,
          staffName: user.name || user.username,
          salesAmount: 0,
          profitGenerated: 0,
          invoicesCreated: 0,
        });
      }
      const row = byStaff.get(uid)!;
      row.salesAmount += sale.totalAmount;
      row.invoicesCreated += 1;
      for (const line of sale.lines) {
        row.profitGenerated += line.salePrice - line.costPrice;
      }
    }

    const attendanceSince = new Date(since);
    const attendance = await prisma.staffAttendance.findMany({
      where: { shopId, date: { gte: attendanceSince } },
      select: { userId: true, logoutTime: true },
    });

    const daysByStaff = new Map<number, number>();
    for (const a of attendance) {
      const count = daysByStaff.get(a.userId) ?? 0;
      daysByStaff.set(a.userId, count + 1);
    }

    const expectedDays = Math.ceil(days / 7) * 5;
    const ranking = Array.from(byStaff.values()).map((r) => {
      const attDays = daysByStaff.get(r.staffId) ?? 0;
      const attendanceScore = expectedDays > 0
        ? Math.min(100, Math.round((attDays / expectedDays) * 100))
        : 0;
      return { ...r, attendanceScore };
    });

    ranking.sort((a, b) => b.profitGenerated - a.profitGenerated);

    return NextResponse.json({
      periodDays: days,
      ranking: ranking.map((r, i) => ({ rank: i + 1, ...r })),
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[AI Staff Performance]", error);
    return NextResponse.json(
      { error: "Failed to fetch staff performance" },
      { status: 500 }
    );
  }
}
