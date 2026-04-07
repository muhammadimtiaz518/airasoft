import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const variants = await prisma.productVariant.findMany({
      where: { product: { shopId } },
      orderBy: [{ product: { name: "asc" } }, { sku: "asc" }],
      include: {
        product: { select: { id: true, name: true, trackIMEI: true } },
      },
    });
    return NextResponse.json(variants);
  } catch (error) {
    console.error("[Variants GET]", error);
    return NextResponse.json({ error: "Failed to fetch variants" }, { status: 500 });
  }
}
