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

    const soldAtFilter =
      from && to
        ? { gte: new Date(from), lte: new Date(to + "T23:59:59") }
        : { not: null };

    const items = await prisma.inventoryItem.findMany({
      where: {
        shopId,
        status: "SOLD",
        soldAt: soldAtFilter,
      },
      include: {
        variant: {
          include: { product: { select: { name: true } } },
        },
        customer: { select: { id: true, name: true } },
      },
      orderBy: { soldAt: "desc" },
    });

    const result = items.map((i) => ({
      imei: i.imei ?? "—",
      product: i.variant?.product?.name ?? "—",
      purchasePrice: i.purchasePrice,
      salePrice: i.salePrice ?? i.purchasePrice,
      profit: i.profit ?? (i.salePrice ?? i.purchasePrice) - i.purchasePrice,
      customer: i.customer?.name ?? "—",
      date: i.soldAt,
    }));

    return NextResponse.json(result);
  } catch (error) {
    console.error("[IMEI Profit Report]", error);
    return NextResponse.json(
      { error: "Failed to fetch IMEI profit report" },
      { status: 500 }
    );
  }
}
