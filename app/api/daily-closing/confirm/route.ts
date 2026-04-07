import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { logActivity } from "@/lib/activity-logger";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    const body = await request.json();
    const {
      date,
      openingCash,
      totalSales,
      totalPurchases,
      totalExpenses,
      closingCash,
      actualCashInDrawer,
      dayNote,
      salesBreakdown,
      purchasesBreakdown,
      expensesBreakdown,
    } = body;

    if (!date) {
      return NextResponse.json({ error: "date is required" }, { status: 400 });
    }
    const closingDate = new Date(date);
    closingDate.setHours(0, 0, 0, 0);
    if (Number.isNaN(closingDate.getTime())) {
      return NextResponse.json({ error: "Invalid date" }, { status: 400 });
    }

    const existing = await prisma.dailyClosingReport.findUnique({
      where: { shopId_closingDate: { shopId, closingDate } },
    });
    if (existing) {
      return NextResponse.json(
        { error: "This day is already closed." },
        { status: 400 }
      );
    }

    const expectedClosing = Number(closingCash) ?? (Number(openingCash) || 0) + (Number(totalSales) || 0) - (Number(totalPurchases) || 0) - (Number(totalExpenses) || 0);
    const actualCash = actualCashInDrawer != null && actualCashInDrawer !== "" ? Number(actualCashInDrawer) : null;
    const cashDiff = actualCash != null && Number.isFinite(actualCash) ? actualCash - expectedClosing : null;

    const report = await prisma.dailyClosingReport.create({
      data: {
        shopId,
        closingDate,
        openingCash: Number(openingCash) || 0,
        totalSales: Number(totalSales) || 0,
        totalPurchases: Number(totalPurchases) || 0,
        totalExpenses: Number(totalExpenses) || 0,
        closingCash: expectedClosing,
        actualCashInDrawer: actualCash,
        cashDifference: cashDiff,
        dayNote: dayNote != null && String(dayNote).trim() !== "" ? String(dayNote).trim() : null,
        salesBreakdown: salesBreakdown && typeof salesBreakdown === "object" ? salesBreakdown : undefined,
        purchasesBreakdown: purchasesBreakdown && typeof purchasesBreakdown === "object" ? purchasesBreakdown : undefined,
        expensesBreakdown: expensesBreakdown && typeof expensesBreakdown === "object" ? expensesBreakdown : undefined,
      },
    });

    logActivity({
      userId: payload?.userId ?? 0,
      shopId,
      action: "CLOSE_DAY",
      module: "Daily Closing",
      details: `Closed day ${closingDate.toISOString().split("T")[0]}. Sales: ${report.totalSales}, Closing cash: ${report.closingCash}`,
    }).catch(() => {});

    return NextResponse.json(report);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Daily Closing Confirm]", error);
    return NextResponse.json(
      { error: "Failed to confirm daily closing" },
      { status: 500 }
    );
  }
}
