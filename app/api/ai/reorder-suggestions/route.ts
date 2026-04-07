import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    thirtyDaysAgo.setHours(0, 0, 0, 0);

    const variants = await prisma.productVariant.findMany({
      where: { product: { shopId } },
      include: { product: { select: { name: true } } },
    });

    const salesByVariant = await prisma.saleLine.groupBy({
      by: ["variantId"],
      where: {
        isReturned: false,
        sale: { shopId, date: { gte: thirtyDaysAgo } },
      },
      _count: { id: true },
    });
    const salesMap = new Map<number, number>(salesByVariant.map((s) => [s.variantId, s._count.id]));

    const stockByVariant = await prisma.inventoryItem.groupBy({
      by: ["variantId"],
      where: { shopId, status: "IN_STOCK" },
      _count: { id: true },
    });
    const stockMap = new Map<number, number>(stockByVariant.map((s) => [s.variantId, s._count.id]));

    const suggestions = variants.map((v) => {
      const unitsSoldLast30Days = salesMap.get(v.id) ?? 0;
      const weeklyAverage = unitsSoldLast30Days / 4;
      const currentStock = stockMap.get(v.id) ?? 0;
      const rawSuggested = weeklyAverage * 2 - currentStock;
      const suggestedOrder = Math.max(0, Math.ceil(rawSuggested));

      return {
        variantId: v.id,
        variantName: `${v.product.name} — ${v.sku}`,
        currentStock,
        weeklyAverage: Math.round(weeklyAverage * 100) / 100,
        suggestedOrder,
      };
    });

    suggestions.sort((a, b) => b.suggestedOrder - a.suggestedOrder);

    return NextResponse.json(suggestions);
  } catch (error) {
    console.error("[AI Reorder Suggestions]", error);
    return NextResponse.json(
      { error: "Failed to fetch reorder suggestions" },
      { status: 500 }
    );
  }
}
