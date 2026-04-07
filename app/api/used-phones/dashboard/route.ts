import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

const IN_STOCK_STATUSES = ["PENDING_TEST", "TESTED", "READY_FOR_SALE", "NEEDS_REPAIR"] as const;

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);

    const inStockStatuses = [...IN_STOCK_STATUSES];
    const [inStock, sold, all] = await Promise.all([
      prisma.usedPhone.count({
        where: { shopId, status: { in: [...IN_STOCK_STATUSES] } },
      }),
      prisma.usedPhone.count({
        where: { shopId, status: "SOLD" },
      }),
      prisma.usedPhone.findMany({
        where: { shopId },
        select: {
          purchasePrice: true,
          expectedSalePrice: true,
          salePrice: true,
          profit: true,
          status: true,
        },
      }),
    ]);

    const totalInvestment = all
      .filter((p) => IN_STOCK_STATUSES.includes(p.status as typeof IN_STOCK_STATUSES[number]))
      .reduce((sum, p) => sum + p.purchasePrice, 0);

    const expectedProfit = all
      .filter((p) => IN_STOCK_STATUSES.includes(p.status as typeof IN_STOCK_STATUSES[number]))
      .reduce((sum, p) => sum + (p.expectedSalePrice - p.purchasePrice), 0);

    const realizedProfit = all
      .filter((p) => p.status === "SOLD" && p.profit != null)
      .reduce((sum, p) => sum + (p.profit ?? 0), 0);

    return NextResponse.json({
      usedPhonesInStock: inStock,
      totalInvestment,
      expectedProfit,
      soldUsedPhones: sold,
      realizedProfit,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Used phones dashboard]", error);
    return NextResponse.json(
      { error: "Failed to fetch dashboard" },
      { status: 500 }
    );
  }
}
