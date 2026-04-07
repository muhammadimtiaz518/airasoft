import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getPayloadFromRequest } from "@/lib/auth";
import { getStaffSettings } from "@/lib/staff-settings";

// GET /api/staff/performance/monthly-report?month=YYYY-MM
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const monthParam = searchParams.get("month");
    const now = new Date();
    const [year, month] = monthParam
      ? monthParam.split("-").map(Number)
      : [now.getFullYear(), now.getMonth() + 1];

    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0, 23, 59, 59, 999);

    const sales = await prisma.sale.findMany({
      where: {
        shopId,
        date: { gte: start, lte: end },
        createdById: { not: null },
      },
      include: {
        createdBy: {
          select: {
            id: true,
            username: true,
            name: true,
            role: true,
            commissionPerSale: true,
          },
        },
        lines: { where: { isReturned: false } },
      },
    });

    const staffSettings = await getStaffSettings(shopId);
    const allowCommission = staffSettings.allowStaffCommission ?? false;

    const byStaff = new Map<
      number,
      {
        staffId: number;
        staffName: string;
        totalSales: number;
        phonesSold: number;
        profitGenerated: number;
        commissionEarned: number;
      }
    >();

    for (const sale of sales) {
      const uid = sale.createdById!;
      const user = sale.createdBy!;
      const commissionPerSale = allowCommission ? (user.commissionPerSale ?? 0) : 0;

      if (!byStaff.has(uid)) {
        byStaff.set(uid, {
          staffId: uid,
          staffName: user.name || user.username,
          totalSales: 0,
          phonesSold: 0,
          profitGenerated: 0,
          commissionEarned: 0,
        });
      }

      const row = byStaff.get(uid)!;
      row.totalSales += sale.totalAmount;
      row.phonesSold += sale.lines.length;
      row.commissionEarned += commissionPerSale * sale.lines.length;

      for (const line of sale.lines) {
        row.profitGenerated += line.salePrice - line.costPrice;
      }
    }

    const report = Array.from(byStaff.values()).sort(
      (a, b) => b.profitGenerated - a.profitGenerated
    );

    return NextResponse.json({
      month: `${year}-${String(month).padStart(2, "0")}`,
      report,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Monthly Report GET]", error);
    return NextResponse.json({ error: "Failed to fetch report" }, { status: 500 });
  }
}
