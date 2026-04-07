import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

function getAgingBucket(days: number): string {
  if (days <= 30) return "0-30 days";
  if (days <= 60) return "31-60 days";
  if (days <= 90) return "61-90 days";
  return "90+ days";
}

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const sales = await prisma.sale.findMany({
      where: { shopId, dueAmount: { gt: 0 } },
      include: {
        customer: { select: { id: true, name: true } },
      },
      orderBy: [{ customerId: "asc" }, { date: "asc" }],
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const rows = sales.map((sale) => {
      const saleDate = new Date(sale.date);
      saleDate.setHours(0, 0, 0, 0);
      const daysOutstanding = Math.floor(
        (today.getTime() - saleDate.getTime()) / (1000 * 60 * 60 * 24)
      );
      const bucket = getAgingBucket(Math.max(0, daysOutstanding));

      return {
        id: sale.id,
        customerId: sale.customerId,
        customer: sale.customer?.name ?? "—",
        invoiceNo: sale.invoiceNo,
        date: sale.date,
        dueAmount: sale.dueAmount,
        daysOutstanding: Math.max(0, daysOutstanding),
        bucket,
      };
    });

    const bucketTotals: Record<string, number> = {
      "0-30 days": 0,
      "31-60 days": 0,
      "61-90 days": 0,
      "90+ days": 0,
    };
    let grandTotal = 0;
    for (const r of rows) {
      bucketTotals[r.bucket] = (bucketTotals[r.bucket] ?? 0) + r.dueAmount;
      grandTotal += r.dueAmount;
    }

    return NextResponse.json({
      rows,
      totals: {
        bucketTotals,
        grandTotal,
      },
    });
  } catch (error) {
    console.error("[Receivable Aging]", error);
    return NextResponse.json(
      { error: "Failed to fetch receivable aging report" },
      { status: 500 }
    );
  }
}
