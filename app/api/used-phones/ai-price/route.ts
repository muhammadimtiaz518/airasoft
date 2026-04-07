import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const brand = searchParams.get("brand")?.trim();
    const model = searchParams.get("model")?.trim();

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const sold = await prisma.usedPhone.findMany({
      where: {
        shopId,
        status: "SOLD",
        soldAt: { gte: thirtyDaysAgo },
        salePrice: { not: null },
      },
      select: {
        brand: true,
        model: true,
        salePrice: true,
      },
    });

    const byModel = new Map<string, { total: number; count: number; brand: string; model: string }>();
    for (const p of sold) {
      const key = `${(p.brand || "").toLowerCase()}|${(p.model || "").toLowerCase()}`;
      const salePrice = p.salePrice ?? 0;
      const existing = byModel.get(key);
      if (existing) {
        existing.total += salePrice;
        existing.count += 1;
      } else {
        byModel.set(key, { total: salePrice, count: 1, brand: p.brand, model: p.model });
      }
    }

    const suggestions: { brand: string; model: string; averageSalePrice: number; count: number; suggestedPrice: number }[] = [];
    for (const [, data] of Array.from(byModel.entries())) {
      const avg = data.count > 0 ? data.total / data.count : 0;
      const suggested = Math.round(avg * 1.025);
      suggestions.push({
        brand: data.brand,
        model: data.model,
        averageSalePrice: Math.round(avg * 100) / 100,
        count: data.count,
        suggestedPrice: suggested,
      });
    }

    if (brand && model) {
      const match = suggestions.find(
        (s) => s.brand.toLowerCase() === brand.toLowerCase() && s.model.toLowerCase() === model.toLowerCase()
      );
      if (match) {
        return NextResponse.json({
          found: true,
          message: `${match.brand} ${match.model} average used price (last 30 days): ${match.averageSalePrice.toLocaleString()}. Suggested selling price: ${match.suggestedPrice.toLocaleString()}.`,
          ...match,
        });
      }
      return NextResponse.json({
        found: false,
        message: `No sales data for ${brand} ${model} in last 30 days.`,
        suggestions: suggestions.slice(0, 10),
      });
    }

    return NextResponse.json({ suggestions });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[AI price suggestion]", error);
    return NextResponse.json(
      { error: "Failed to get price suggestion" },
      { status: 500 }
    );
  }
}
