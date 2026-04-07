import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

/**
 * GET /api/ai/dead-stock
 * Products not sold in last N days (default 30).
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const days = Math.min(90, Math.max(7, parseInt(searchParams.get("days") || "30", 10)));

    const since = new Date();
    since.setDate(since.getDate() - days);
    since.setHours(0, 0, 0, 0);

    const soldVariants = await prisma.saleLine.findMany({
      where: {
        isReturned: false,
        sale: { shopId, date: { gte: since } },
      },
      select: { variantId: true },
      distinct: ["variantId"],
    });
    const soldIds = new Set(soldVariants.map((v: { variantId: number }) => v.variantId));

    const inStockByVariant = await prisma.inventoryItem.groupBy({
      by: ["variantId"],
      where: { shopId, status: "IN_STOCK" },
      _count: { id: true },
    });

    type StockByVariant = { variantId: number; _count: { id: number } };
    const deadVariants = inStockByVariant.filter((v: StockByVariant) => !soldIds.has(v.variantId));
    const variantIds = deadVariants.map((v: StockByVariant) => v.variantId);

    if (variantIds.length === 0) {
      return NextResponse.json({
        periodDays: days,
        deadStockModels: [],
        count: 0,
      });
    }

    const variants = await prisma.productVariant.findMany({
      where: { id: { in: variantIds } },
      select: {
        id: true,
        sku: true,
        product: { select: { name: true } },
      },
    });

    const countMap = new Map(deadVariants.map((v: StockByVariant) => [v.variantId, v._count.id]));
    const models = variants.map((v: { id: number; sku: string; product: { name: string } }) => ({
      variantId: v.id,
      model: `${v.product.name} — ${v.sku}`,
      stockQty: countMap.get(v.id) ?? 0,
    }));

    return NextResponse.json({
      periodDays: days,
      deadStockModels: models,
      count: models.length,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[AI Dead Stock]", error);
    return NextResponse.json(
      { error: "Failed to detect dead stock" },
      { status: 500 }
    );
  }
}
