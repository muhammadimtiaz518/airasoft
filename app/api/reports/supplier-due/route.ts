import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);

    const purchases = await prisma.purchase.findMany({
      where: { shopId, status: "SAVED" },
      select: {
        supplierId: true,
        totalAmount: true,
        paidAmount: true,
        dueAmount: true,
      },
    });

    const bySupplier = new Map<
      string,
      { totalPurchase: number; totalPaid: number; remainingBalance: number }
    >();

    const suppliers = await prisma.supplier.findMany({
      where: { shopId },
      select: { id: true, name: true },
    });

    for (const s of suppliers) {
      bySupplier.set(s.id, { totalPurchase: 0, totalPaid: 0, remainingBalance: 0 });
    }

    for (const p of purchases) {
      const agg = bySupplier.get(p.supplierId);
      if (!agg) continue;
      agg.totalPurchase += p.totalAmount;
      agg.totalPaid += p.paidAmount;
      agg.remainingBalance += p.dueAmount;
    }

    const rows = suppliers
      .map((s) => {
        const agg = bySupplier.get(s.id)!;
        return {
          supplier: s.name,
          totalPurchase: agg.totalPurchase,
          totalPaid: agg.totalPaid,
          remainingBalance: agg.remainingBalance,
        };
      })
      .filter((r) => r.remainingBalance > 0)
      .sort((a, b) => b.remainingBalance - a.remainingBalance);

    return NextResponse.json(rows);
  } catch (error) {
    console.error("[Reports Supplier Due]", error);
    return NextResponse.json({ error: "Failed to fetch supplier due" }, { status: 500 });
  }
}
