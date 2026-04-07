import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

/**
 * AI Price Suggestion Engine
 * Formula: suggestedPrice = purchasePrice + targetProfit + demandAdjustment
 * - High demand → increase price (positive demandAdjustment)
 * - Slow stock → decrease price (negative demandAdjustment)
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const variantIdParam = searchParams.get("variantId");
    const inventoryIdParam = searchParams.get("inventoryId");
    const targetMarginPercent = parseFloat(searchParams.get("targetMargin") || "7.5");

    if (!variantIdParam) {
      return NextResponse.json(
        { error: "variantId query parameter is required" },
        { status: 400 }
      );
    }
    const variantId = parseInt(variantIdParam, 10);
    if (isNaN(variantId)) {
      return NextResponse.json({ error: "Invalid variantId" }, { status: 400 });
    }

    const variant = await prisma.productVariant.findFirst({
      where: { id: variantId, product: { shopId } },
      include: { product: { select: { name: true } } },
    });
    if (!variant) {
      return NextResponse.json({ variantId, error: "Variant not found" }, { status: 404 });
    }

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    sevenDaysAgo.setHours(0, 0, 0, 0);
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    thirtyDaysAgo.setHours(0, 0, 0, 0);

    const [recentSales, inStock, salesLast7Days, salesLast30Days] = await Promise.all([
      prisma.saleLine.findMany({
        where: {
          isReturned: false,
          variantId,
          sale: { shopId },
        },
        orderBy: { sale: { date: "desc" } },
        take: 50,
        select: { salePrice: true, costPrice: true },
      }),
      prisma.inventoryItem.findMany({
        where: {
          shopId,
          variantId,
          status: "IN_STOCK",
          ...(inventoryIdParam ? { id: parseInt(inventoryIdParam, 10) } : {}),
        },
        select: { id: true, purchasePrice: true },
        take: inventoryIdParam ? 1 : 10,
      }),
      prisma.saleLine.count({
        where: {
          isReturned: false,
          variantId,
          sale: { shopId, date: { gte: sevenDaysAgo } },
        },
      }),
      prisma.saleLine.count({
        where: {
          isReturned: false,
          variantId,
          sale: { shopId, date: { gte: thirtyDaysAgo } },
        },
      }),
    ]);

    const purchasePrice =
      inStock.length > 0
        ? inStock.reduce((s, i) => s + i.purchasePrice, 0) / inStock.length
        : variant.defaultPurchasePrice ?? 0;
    const stockQuantity = await prisma.inventoryItem.count({
      where: { shopId, variantId, status: "IN_STOCK" },
    });

    const avgSalePrice =
      recentSales.length > 0
        ? recentSales.reduce((s, l) => s + l.salePrice, 0) / recentSales.length
        : variant.defaultSalePrice ?? variant.walkInPrice ?? purchasePrice * 1.1;

    const targetProfit = purchasePrice * (targetMarginPercent / 100);

    let demandAdjustment = 0;
    const demandHigh = salesLast7Days >= 5 || (salesLast30Days >= 10 && stockQuantity < 5);
    const stockSlow = stockQuantity > 3 && salesLast7Days === 0 && salesLast30Days < 2;

    if (demandHigh) {
      demandAdjustment = Math.min(purchasePrice * 0.03, 5000);
    } else if (stockSlow) {
      demandAdjustment = -Math.min(purchasePrice * 0.02, 3000);
    }

    const suggestedPrice = Math.round(
      (purchasePrice + targetProfit + demandAdjustment) * 100
    ) / 100;
    const expectedProfit = Math.round((suggestedPrice - purchasePrice) * 100) / 100;

    return NextResponse.json({
      variantId,
      model: `${variant.product.name} — ${variant.sku}`,
      purchasePrice,
      suggestedPrice,
      expectedProfit,
      targetProfit,
      demandAdjustment,
      demandHigh,
      stockSlow,
      stockQuantity,
      salesLast7Days,
      salesLast30Days,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[AI Price Suggestion]", error);
    return NextResponse.json(
      { error: "Failed to suggest price" },
      { status: 500 }
    );
  }
}
