import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getPayloadFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

type StaffInsight = {
  type: "TOP_PROFIT" | "LOW_PERFORMANCE" | "INACTIVE" | "SALES_DROP" | "HIGH_RISK";
  severity: "info" | "warning" | "critical";
  staffName: string;
  staffId: number;
  message: string;
  metric?: number;
  changePercent?: number;
};

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const insights: StaffInsight[] = [];
    const now = new Date();

    // This week
    const weekStart = new Date(now);
    weekStart.setDate(weekStart.getDate() - 7);
    // Previous week for comparison
    const prevWeekStart = new Date(weekStart);
    prevWeekStart.setDate(prevWeekStart.getDate() - 7);

    const staffList = await prisma.user.findMany({
      where: { shopId, role: { not: "OWNER" }, status: "ACTIVE" },
      select: { id: true, username: true, name: true },
    });

    if (staffList.length === 0) {
      return NextResponse.json({
        insights: [],
        topStaff: [],
        lowPerformers: [],
        inactiveStaff: [],
        trends: [],
      });
    }

    const staffMap = new Map(staffList.map((s) => [s.id, s.name || s.username]));

    const salesThisWeek = await prisma.sale.findMany({
      where: {
        shopId,
        date: { gte: weekStart, lte: now },
        createdById: { not: null },
      },
      include: {
        lines: { where: { isReturned: false } },
      },
    });

    const salesPrevWeek = await prisma.sale.findMany({
      where: {
        shopId,
        date: { gte: prevWeekStart, lt: weekStart },
        createdById: { not: null },
      },
      include: {
        lines: { where: { isReturned: false } },
      },
    });

    const thisWeekByStaff = new Map<
      number,
      { salesAmount: number; phonesSold: number; profit: number }
    >();
    const prevWeekByStaff = new Map<
      number,
      { salesAmount: number; phonesSold: number; profit: number }
    >();

    for (const sale of salesThisWeek) {
      const uid = sale.createdById!;
      if (!thisWeekByStaff.has(uid)) {
        thisWeekByStaff.set(uid, { salesAmount: 0, phonesSold: 0, profit: 0 });
      }
      const row = thisWeekByStaff.get(uid)!;
      row.salesAmount += sale.totalAmount;
      row.phonesSold += sale.lines.length;
      for (const line of sale.lines) {
        row.profit += line.salePrice - line.costPrice;
      }
    }

    for (const sale of salesPrevWeek) {
      const uid = sale.createdById!;
      if (!prevWeekByStaff.has(uid)) {
        prevWeekByStaff.set(uid, { salesAmount: 0, phonesSold: 0, profit: 0 });
      }
      const row = prevWeekByStaff.get(uid)!;
      row.salesAmount += sale.totalAmount;
      row.phonesSold += sale.lines.length;
      for (const line of sale.lines) {
        row.profit += line.salePrice - line.costPrice;
      }
    }

    const allStaffWithData = staffList.map((s) => {
      const tw = thisWeekByStaff.get(s.id) ?? { salesAmount: 0, phonesSold: 0, profit: 0 };
      const pw = prevWeekByStaff.get(s.id) ?? { salesAmount: 0, phonesSold: 0, profit: 0 };
      const salesDrop =
        pw.salesAmount > 0
          ? ((pw.salesAmount - tw.salesAmount) / pw.salesAmount) * 100
          : 0;
      return {
        staffId: s.id,
        staffName: s.name || s.username,
        thisWeek: tw,
        prevWeek: pw,
        salesDrop,
      };
    });

    const sortedByProfit = [...allStaffWithData].sort(
      (a, b) => b.thisWeek.profit - a.thisWeek.profit
    );
    const top3 = sortedByProfit.filter((s) => s.thisWeek.profit > 0).slice(0, 3);
    const lowPerformers = allStaffWithData.filter(
      (s) => s.thisWeek.profit === 0 && s.thisWeek.salesAmount === 0
    );
    const inactiveStaff = staffList.filter(
      (s) => !thisWeekByStaff.has(s.id) && !prevWeekByStaff.has(s.id)
    );
    const salesDropped = allStaffWithData.filter((s) => s.salesDrop >= 30);

    for (const s of top3) {
      insights.push({
        type: "TOP_PROFIT",
        severity: "info",
        staffId: s.staffId,
        staffName: s.staffName,
        message: `${s.staffName} is top performing staff this week`,
        metric: s.thisWeek.profit,
      });
    }

    for (const s of salesDropped) {
      if (s.prevWeek.salesAmount > 0) {
        insights.push({
          type: "SALES_DROP",
          severity: "warning",
          staffId: s.staffId,
          staffName: s.staffName,
          message: `${s.staffName} sales dropped by ${Math.round(s.salesDrop)}%`,
          changePercent: s.salesDrop,
        });
      }
    }

    for (const s of lowPerformers) {
      if (s.prevWeek.salesAmount > 0) {
        insights.push({
          type: "LOW_PERFORMANCE",
          severity: "warning",
          staffId: s.staffId,
          staffName: s.staffName,
          message: `${s.staffName} has no sales this week`,
        });
      }
    }

    for (const s of inactiveStaff) {
      insights.push({
        type: "INACTIVE",
        severity: "info",
        staffId: s.id,
        staffName: s.name || s.username,
        message: `${s.name || s.username} has no sales in the last 2 weeks`,
      });
    }

    return NextResponse.json({
      insights,
      topStaff: top3.map((s) => ({
        staffId: s.staffId,
        staffName: s.staffName,
        profit: s.thisWeek.profit,
        salesAmount: s.thisWeek.salesAmount,
        phonesSold: s.thisWeek.phonesSold,
      })),
      lowPerformers: lowPerformers.map((s) => ({
        staffId: s.staffId,
        staffName: s.staffName,
      })),
      inactiveStaff: inactiveStaff.map((s) => ({
        staffId: s.id,
        staffName: s.name || s.username,
      })),
      trends: allStaffWithData
        .filter((s) => s.prevWeek.salesAmount > 0 || s.thisWeek.salesAmount > 0)
        .map((s) => ({
          staffId: s.staffId,
          staffName: s.staffName,
          thisWeekProfit: s.thisWeek.profit,
          prevWeekProfit: s.prevWeek.profit,
          changePercent:
            s.prevWeek.profit > 0
              ? ((s.thisWeek.profit - s.prevWeek.profit) / s.prevWeek.profit) * 100
              : s.thisWeek.profit > 0
                ? 100
                : 0,
        })),
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[AI Staff Insights]", error);
    return NextResponse.json({ error: "Failed to load insights" }, { status: 500 });
  }
}
