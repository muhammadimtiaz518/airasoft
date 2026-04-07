import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0, 23, 59, 59);

    const lines = await prisma.saleLine.findMany({
      where: {
        isReturned: false,
        sale: { shopId, date: { gte: monthStart, lte: monthEnd } },
      },
      include: {
        variant: {
          include: { product: { select: { name: true } } },
        },
      },
    });

    const byVariant = new Map<
      number,
      { model: string; variantId: number; totalProfit: number; unitsSold: number }
    >();

    for (const line of lines) {
      const key = line.variantId;
      const model = line.variant?.product?.name ?? "Unknown";
      const profit = line.salePrice - line.costPrice;
      const existing = byVariant.get(key);
      if (existing) {
        existing.totalProfit += profit;
        existing.unitsSold += 1;
      } else {
        byVariant.set(key, {
          model,
          variantId: key,
          totalProfit: profit,
          unitsSold: 1,
        });
      }
    }

    const result = Array.from(byVariant.values())
      .sort((a, b) => b.totalProfit - a.totalProfit)
      .slice(0, 10);

    return NextResponse.json(result);
  } catch (error) {
    console.error("[Dashboard Top Models]", error);
    return NextResponse.json(
      { error: "Failed to fetch top models" },
      { status: 500 }
    );
  }
}
