import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { requireFeature } from "@/lib/shop-features";
import { assertStaffUiPermission } from "@/lib/staff-ui-permissions";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const uiSalesErr = await assertStaffUiPermission(request, shopId, "canViewSales");
    if (uiSalesErr) return uiSalesErr;
    const featureErr = await requireFeature(shopId, "ADVANCED_REPORTS");
    if (featureErr) return featureErr;
    const { searchParams } = new URL(request.url);
    const filter = searchParams.get("filter") || "today";
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(todayStart);
    todayEnd.setDate(todayEnd.getDate() + 1);
    const yesterdayStart = new Date(todayStart);
    yesterdayStart.setDate(yesterdayStart.getDate() - 1);

    let dateFilter: { gte?: Date; lte?: Date; lt?: Date } = {};
    if (filter === "today") {
      dateFilter = { gte: todayStart, lt: todayEnd };
    } else if (filter === "yesterday") {
      dateFilter = { gte: yesterdayStart, lt: todayStart };
    } else if (from && to) {
      dateFilter = {
        gte: new Date(from + "T00:00:00"),
        lte: new Date(to + "T23:59:59"),
      };
    } else {
      dateFilter = { gte: todayStart, lt: todayEnd };
    }

    const sales = await prisma.sale.findMany({
      where: { shopId, date: dateFilter },
      include: {
        customer: { select: { name: true } },
        lines: { select: { salePrice: true, costPrice: true } },
        accessoryLines: { select: { salePrice: true, costPrice: true, quantity: true } },
      },
      orderBy: { date: "desc" },
    });

    const rows = sales.map((s) => {
      const lineProfit = s.lines.reduce((sum, l) => sum + (l.salePrice - (l.costPrice ?? 0)), 0);
      const accProfit = s.accessoryLines.reduce(
        (sum, a) => sum + (a.salePrice * (a.quantity ?? 1) - (a.costPrice ?? 0)),
        0
      );
      const itemsCount = s.lines.length + s.accessoryLines.reduce((sum, a) => sum + (a.quantity ?? 1), 0);
      return {
        id: s.id,
        date: s.date.toISOString().split("T")[0],
        invoiceNo: s.invoiceNo,
        customerName: s.customer.name,
        itemsCount,
        totalAmount: s.totalAmount,
        profit: lineProfit + accProfit,
      };
    });

    return NextResponse.json(rows);
  } catch (error) {
    console.error("[Reports Sales]", error);
    return NextResponse.json({ error: "Failed to fetch sales report" }, { status: 500 });
  }
}
