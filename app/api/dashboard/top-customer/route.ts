import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

/**
 * GET /api/dashboard/top-customer
 * Customer with highest total purchase value (sales grouped by customer, sum totalAmount DESC).
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    thirtyDaysAgo.setHours(0, 0, 0, 0);

    const sales = await prisma.sale.findMany({
      where: {
        shopId,
        date: { gte: thirtyDaysAgo },
      },
      select: {
        customerId: true,
        totalAmount: true,
        id: true,
      },
    });

    const byCustomer = new Map<number, { totalPurchase: number; invoiceCount: number }>();
    for (const s of sales) {
      if (s.customerId == null) continue;
      const cur = byCustomer.get(s.customerId) ?? { totalPurchase: 0, invoiceCount: 0 };
      cur.totalPurchase += s.totalAmount;
      cur.invoiceCount += 1;
      byCustomer.set(s.customerId, cur);
    }

    const sorted = Array.from(byCustomer.entries())
      .map(([customerId, data]) => ({ customerId, ...data }))
      .sort((a, b) => b.totalPurchase - a.totalPurchase);

    if (sorted.length === 0) {
      return NextResponse.json({
        customerName: "—",
        totalPurchase: 0,
        invoiceCount: 0,
      });
    }

    const top = sorted[0];
    const customer = await prisma.customer.findUnique({
      where: { id: top.customerId, shopId },
      select: { name: true },
    });

    return NextResponse.json({
      customerName: customer?.name ?? "—",
      totalPurchase: top.totalPurchase,
      invoiceCount: top.invoiceCount,
    });
  } catch (error) {
    console.error("[Dashboard Top Customer]", error);
    return NextResponse.json(
      { error: "Failed to fetch top customer" },
      { status: 500 }
    );
  }
}
