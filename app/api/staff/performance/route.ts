import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getPayloadFromRequest } from "@/lib/auth";

// GET /api/staff/performance - sales & profit by staff
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const from = searchParams.get("from"); // YYYY-MM-DD
    const to = searchParams.get("to");

    const dateFilter: { gte?: Date; lte?: Date } = {};
    if (from) dateFilter.gte = new Date(from);
    if (to) dateFilter.lte = new Date(to);

    const sales = await prisma.sale.findMany({
      where: {
        shopId,
        ...(Object.keys(dateFilter).length ? { date: dateFilter } : {}),
      },
      include: {
        createdBy: { select: { id: true, username: true, name: true, role: true, dailySalary: true, monthlySalary: true, dailyAllowance: true, commissionPerSale: true } },
        lines: {
          include: {
            variant: { select: { sku: true } },
            inventory: { select: { imei: true } },
          },
        },
      },
    });

    const byStaff = new Map<
      number,
      { user: { id: number; username: string; name: string | null; role: string; dailySalary: number | null; monthlySalary: number | null; dailyAllowance: number | null; commissionPerSale: number | null }; salesAmount: number; invoices: number; phonesSold: number; profitContribution: number }
    >();

    for (const sale of sales) {
      if (!sale.createdById || !sale.createdBy) continue;
      const uid = sale.createdById;
      const user = sale.createdBy;

      if (!byStaff.has(uid)) {
        byStaff.set(uid, {
          user: { id: user.id, username: user.username, name: user.name, role: user.role, dailySalary: user.dailySalary, monthlySalary: user.monthlySalary, dailyAllowance: user.dailyAllowance, commissionPerSale: user.commissionPerSale },
          salesAmount: 0,
          invoices: 0,
          phonesSold: 0,
          profitContribution: 0,
        });
      }

      const row = byStaff.get(uid)!;
      row.salesAmount += sale.totalAmount;
      row.invoices += 1;

      for (const line of sale.lines) {
        if (line.isReturned) continue;
        row.phonesSold += 1;
        row.profitContribution += line.salePrice - line.costPrice;
      }
    }

    const result = Array.from(byStaff.values()).sort((a, b) => b.salesAmount - a.salesAmount);

    return NextResponse.json(result);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Staff Performance GET]", error);
    return NextResponse.json({ error: "Failed to fetch performance" }, { status: 500 });
  }
}
