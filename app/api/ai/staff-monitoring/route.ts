import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwnerOrManager } from "@/lib/staff-permissions";

export const dynamic = "force-dynamic";

type StaffAlert = {
  type: "TOP_PERFORMER" | "LOW_PERFORMER" | "STOCK_MISMATCH_FREQUENT" | "SUSPICIOUS";
  severity: "info" | "warning" | "critical";
  staffId: number;
  staffName: string;
  message: string;
  metric?: number;
};

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const alerts: StaffAlert[] = [];
    const staffList = await prisma.user.findMany({
      where: { shopId, role: { not: "OWNER" }, status: "ACTIVE" },
      select: { id: true, username: true, name: true },
    });

    if (staffList.length === 0) {
      return NextResponse.json({
        alerts: [],
        topPerformers: [],
        lowPerformers: [],
        stockMismatchStaff: [],
      });
    }

    const staffIds = staffList.map((s) => s.id);
    const staffMap = new Map<number, string>(staffList.map((s) => [s.id, s.name || s.username]));

    // Performance: sales amount, phones sold per staff (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const salesByStaff = await prisma.sale.groupBy({
      by: ["createdById"],
      where: {
        shopId,
        createdAt: { gte: thirtyDaysAgo },
        createdById: { in: staffIds },
      },
      _sum: { totalAmount: true },
      _count: { id: true },
    });

    const saleItemsByStaff = await prisma.saleLine.groupBy({
      by: ["saleId"],
      where: {
        sale: {
          shopId,
          createdAt: { gte: thirtyDaysAgo },
          createdById: { in: staffIds },
        },
      },
    });

    const saleToStaff = await prisma.sale.findMany({
      where: {
        shopId,
        createdAt: { gte: thirtyDaysAgo },
        createdById: { in: staffIds },
      },
      select: { id: true, createdById: true },
    });
    const saleToStaffMap = new Map<number, number>(saleToStaff.map((s) => [s.id, s.createdById!]));

    let totalPhonesByStaff = new Map<number, number>();
    for (const si of saleItemsByStaff) {
      const staffId = saleToStaffMap.get(si.saleId);
      if (staffId) {
        totalPhonesByStaff.set(staffId, (totalPhonesByStaff.get(staffId) ?? 0) + 1);
      }
    }

    const perfData = staffIds.map((id) => {
      const sales = salesByStaff.find((s) => s.createdById === id);
      const amount = Number(sales?._sum.totalAmount ?? 0);
      const phonesSold = totalPhonesByStaff.get(id) ?? 0;
      return { staffId: id, amount, phonesSold };
    });

    const sortedByAmount = [...perfData].sort((a, b) => b.amount - a.amount);
    const top3 = sortedByAmount.slice(0, 3).filter((p) => p.amount > 0);
    const bottom3 = sortedByAmount.slice(-3).filter((p) => p.amount === 0 && p.phonesSold === 0).reverse();

    for (const p of top3) {
      alerts.push({
        type: "TOP_PERFORMER",
        severity: "info",
        staffId: p.staffId,
        staffName: staffMap.get(p.staffId) ?? "Unknown",
        message: `${staffMap.get(p.staffId)} is a top performer (${p.amount.toLocaleString()} sales, ${p.phonesSold} phones)`,
        metric: p.amount,
      });
    }

    for (const p of bottom3) {
      if (p.staffId && perfData.some((x) => x.staffId === p.staffId && x.amount === 0 && x.phonesSold === 0)) {
        alerts.push({
          type: "LOW_PERFORMER",
          severity: "warning",
          staffId: p.staffId,
          staffName: staffMap.get(p.staffId) ?? "Unknown",
          message: `${staffMap.get(p.staffId)} has no sales in the last 30 days`,
        });
      }
    }

    // Stock audit mismatches per staff (last 90 days)
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    const auditTasksWithIssues = await prisma.stockAuditTask.findMany({
      where: {
        shopId,
        date: { gte: ninetyDaysAgo },
        staffId: { in: staffIds },
        issuesFound: { gt: 0 },
      },
      select: { staffId: true },
    });

    const mismatchCountByStaff = new Map<number, number>();
    for (const t of auditTasksWithIssues) {
      if (t.staffId) {
        mismatchCountByStaff.set(t.staffId, (mismatchCountByStaff.get(t.staffId) ?? 0) + 1);
      }
    }

    const frequentMismatchThreshold = 3;
    for (const [staffId, count] of Array.from(mismatchCountByStaff.entries())) {
      if (count >= frequentMismatchThreshold) {
        alerts.push({
          type: "STOCK_MISMATCH_FREQUENT",
          severity: "critical",
          staffId,
          staffName: staffMap.get(staffId) ?? "Unknown",
          message: `Staff ${staffMap.get(staffId)} has repeated stock mismatches (${count} audits with issues)`,
          metric: count,
        });
      }
    }

    return NextResponse.json({
      alerts,
      topPerformers: top3.map((p) => ({
        staffId: p.staffId,
        staffName: staffMap.get(p.staffId),
        salesAmount: p.amount,
        phonesSold: totalPhonesByStaff.get(p.staffId) ?? 0,
      })),
      lowPerformers: bottom3.map((p) => ({
        staffId: p.staffId,
        staffName: staffMap.get(p.staffId),
      })),
      stockMismatchStaff: [...mismatchCountByStaff.entries()]
        .filter(([, c]) => c >= frequentMismatchThreshold)
        .map(([staffId, count]) => ({
          staffId,
          staffName: staffMap.get(staffId),
          mismatchCount: count,
        })),
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[AI Staff Monitoring]", error);
    return NextResponse.json({ error: "Failed to load staff monitoring" }, { status: 500 });
  }
}
