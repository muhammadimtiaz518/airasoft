import { NextRequest, NextResponse } from "next/server";
import { UsedPhoneStatus } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);

    const inStockStatuses: UsedPhoneStatus[] = [
      UsedPhoneStatus.PENDING_TEST,
      UsedPhoneStatus.TESTED,
      UsedPhoneStatus.READY_FOR_SALE,
      UsedPhoneStatus.NEEDS_REPAIR,
    ];
    const [inStock, sold, all] = await Promise.all([
      prisma.usedPhone.count({
        where: { shopId, status: { in: inStockStatuses } },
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
      .filter((p) => inStockStatuses.includes(p.status))
      .reduce((sum, p) => sum + p.purchasePrice, 0);

    const expectedProfit = all
      .filter((p) => inStockStatuses.includes(p.status))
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
