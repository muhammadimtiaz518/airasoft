import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const lines = await prisma.saleLine.findMany({
      where: {
        isReturned: false,
        sale: { shopId, date: { gte: today, lt: tomorrow } },
      },
      include: {
        variant: {
          include: { product: { select: { name: true } } },
        },
      },
    });

    const byVariant = new Map<
      number,
      { variantId: number; variantName: string; sku: string; units: number }
    >();

    for (const line of lines) {
      const key = line.variantId;
      const existing = byVariant.get(key);
      const display = `${line.variant.product.name} — ${line.variant.sku}`;
      if (existing) {
        existing.units += 1;
      } else {
        byVariant.set(key, {
          variantId: key,
          variantName: display,
          sku: line.variant.sku,
          units: 1,
        });
      }
    }

    const topProducts = Array.from(byVariant.values())
      .sort((a, b) => b.units - a.units)
      .slice(0, 10);

    return NextResponse.json(topProducts);
  } catch (error) {
    console.error("[Dashboard Top Products]", error);
    return NextResponse.json(
      { error: "Failed to fetch top products" },
      { status: 500 }
    );
  }
}
