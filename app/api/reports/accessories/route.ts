import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

/**
 * GET /api/reports/accessories
 * Accessory revenue and top selling accessories.
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const dateFilter: { gte?: Date; lte?: Date } = {};
    if (from) dateFilter.gte = new Date(from);
    if (to) dateFilter.lte = new Date(to);

    const where = { shopId, ...(Object.keys(dateFilter).length ? { date: dateFilter } : {}) };

    const saleLines = await prisma.accessorySaleLine.findMany({
      where: { sale: where },
      include: {
        accessory: { select: { id: true, name: true } },
      },
    });

    const byProduct = new Map<number, { name: string; revenue: number; quantity: number }>();
    let totalAccessoryRevenue = 0;
    let totalAccessoryQuantity = 0;

    for (const line of saleLines) {
      const qty = line.quantity;
      const rev = line.salePrice * qty;
      totalAccessoryRevenue += rev;
      totalAccessoryQuantity += qty;

      const existing = byProduct.get(line.accessoryProductId);
      if (existing) {
        existing.revenue += rev;
        existing.quantity += qty;
      } else {
        byProduct.set(line.accessoryProductId, {
          name: line.accessory.name,
          revenue: rev,
          quantity: qty,
        });
      }
    }

    const topSelling = Array.from(byProduct.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 20);

    return NextResponse.json({
      totalAccessoryRevenue,
      totalAccessoryQuantity,
      topSelling,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Accessory Report]", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
