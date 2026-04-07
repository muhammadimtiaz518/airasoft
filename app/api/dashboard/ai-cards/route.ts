import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export type AICard = {
  id: string;
  type: "HIGH_DEMAND" | "LOW_PROFIT" | "DEAD_STOCK" | "PRICE_INCREASE";
  title: string;
  message: string;
  variantId?: number;
  model?: string;
  priceIncrease?: number;
  suggestedPrice?: number;
};

/**
 * GET /api/dashboard/ai-cards
 * AI cards: High Demand, Low Profit, Dead Stock, Price Increase Suggestion
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const cards: AICard[] = [];

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    sevenDaysAgo.setHours(0, 0, 0, 0);
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    thirtyDaysAgo.setHours(0, 0, 0, 0);

    const [sales7ByVariant, sales30ByVariant, stockByVariant, variants, profitByVariant] =
      await Promise.all([
        prisma.saleLine.groupBy({
          by: ["variantId"],
          where: {
            isReturned: false,
            sale: { shopId, date: { gte: sevenDaysAgo } },
          },
          _count: { id: true },
        }),
        prisma.saleLine.groupBy({
          by: ["variantId"],
          where: {
            isReturned: false,
            sale: { shopId, date: { gte: thirtyDaysAgo } },
          },
          _count: { id: true },
        }),
        prisma.inventoryItem.groupBy({
          by: ["variantId"],
          where: { shopId, status: "IN_STOCK" },
          _count: { id: true },
        }),
        prisma.productVariant.findMany({
          where: { product: { shopId } },
          include: { product: { select: { name: true } } },
        }),
        prisma.saleLine.groupBy({
          by: ["variantId"],
          where: {
            isReturned: false,
            sale: { shopId, date: { gte: thirtyDaysAgo } },
          },
          _sum: { salePrice: true, costPrice: true },
        }),
      ]);

    const sales7Map = new Map<number, number>(sales7ByVariant.map((s) => [s.variantId!, s._count.id]));
    const sales30Map = new Map<number, number>(sales30ByVariant.map((s) => [s.variantId!, s._count.id]));
    const stockMap = new Map<number, number>(stockByVariant.map((s) => [s.variantId, s._count.id]));
    const profitMap = new Map<number, number>(
      profitByVariant.map((p) => [
        p.variantId!,
        (p._sum.salePrice ?? 0) - (p._sum.costPrice ?? 0),
      ])
    );

    const inventoryItems = await prisma.inventoryItem.findMany({
      where: { shopId, status: "IN_STOCK" },
      select: { variantId: true, createdAt: true },
    });

    for (const v of variants) {
      const sold7 = sales7Map.get(v.id) ?? 0;
      const sold30 = sales30Map.get(v.id) ?? 0;
      const stock = stockMap.get(v.id) ?? 0;
      const profit = profitMap.get(v.id) ?? 0;
      const modelName = v.product.name;

      if (sold7 >= 5 && stock < 5) {
        const priceIncrease = Math.round((v.walkInPrice ?? v.defaultSalePrice ?? 0) * 0.02);
        if (priceIncrease > 0) {
          cards.push({
            id: `price-increase-${v.id}`,
            type: "PRICE_INCREASE",
            title: "Price Increase Suggestion",
            message: `${modelName} demand rising — Increase price by ${priceIncrease.toLocaleString()}`,
            variantId: v.id,
            model: modelName,
            priceIncrease,
          });
        }
      }

      if (sold7 >= 5 && stock > 0) {
        cards.push({
          id: `high-demand-${v.id}`,
          type: "HIGH_DEMAND",
          title: "High Demand Product",
          message: `${modelName} — ${sold7} sold in 7 days`,
          variantId: v.id,
          model: modelName,
        });
      }

      if (sold30 > 0 && profit < 0) {
        cards.push({
          id: `low-profit-${v.id}`,
          type: "LOW_PROFIT",
          title: "Low Profit Product",
          message: `${modelName} — ${sold30} sold, net loss`,
          variantId: v.id,
          model: modelName,
        });
      }

      if (sold30 === 0 && stock > 0) {
        const variantItems = inventoryItems.filter((i) => i.variantId === v.id);
        const oldest = variantItems.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())[0];
        const daysInStock = oldest
          ? Math.floor((Date.now() - oldest.createdAt.getTime()) / (24 * 60 * 60 * 1000))
          : 0;
        if (daysInStock >= 30) {
          const currentPrice = v.walkInPrice ?? v.defaultSalePrice ?? 0;
          const suggestedPrice = Math.round(currentPrice * 0.95);
          cards.push({
            id: `dead-stock-${v.id}`,
            type: "DEAD_STOCK",
            title: "Dead Stock Warning",
            message: `${modelName} — ${daysInStock} days unsold, suggest 5% discount`,
            variantId: v.id,
            model: modelName,
            suggestedPrice,
          });
        }
      }
    }

    const priority = { PRICE_INCREASE: 0, HIGH_DEMAND: 1, LOW_PROFIT: 2, DEAD_STOCK: 3 };
    cards.sort((a, b) => priority[a.type] - priority[b.type]);

    return NextResponse.json({ cards: cards.slice(0, 8) });
  } catch (error) {
    console.error("[Dashboard AI Cards]", error);
    return NextResponse.json(
      { error: "Failed to fetch AI cards" },
      { status: 500 }
    );
  }
}
