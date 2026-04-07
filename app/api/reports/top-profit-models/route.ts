import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const dateFilter =
      from && to
        ? { sale: { date: { gte: new Date(from), lte: new Date(to + "T23:59:59") } } }
        : {};

    const lines = await prisma.saleLine.findMany({
      where: {
        isReturned: false,
        sale: { shopId },
        ...dateFilter,
      },
      include: {
        variant: {
          include: { product: { select: { name: true } } },
        },
      },
    });

    const byVariant = new Map<
      number,
      { model: string; variantId: number; unitsSold: number; totalProfit: number }
    >();

    for (const line of lines) {
      const key = line.variantId;
      const model = `${line.variant?.product?.name ?? "—"} (${line.variant?.sku ?? "—"})`;
      const profit = line.salePrice - line.costPrice;
      const existing = byVariant.get(key);
      if (existing) {
        existing.unitsSold += 1;
        existing.totalProfit += profit;
      } else {
        byVariant.set(key, {
          model,
          variantId: key,
          unitsSold: 1,
          totalProfit: profit,
        });
      }
    }

    const result = Array.from(byVariant.values()).sort(
      (a, b) => b.totalProfit - a.totalProfit
    );

    return NextResponse.json(result);
  } catch (error) {
    console.error("[Top Profit Models Report]", error);
    return NextResponse.json(
      { error: "Failed to fetch top profit models" },
      { status: 500 }
    );
  }
}
