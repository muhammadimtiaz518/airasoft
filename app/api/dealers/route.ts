import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { requireFeature } from "@/lib/shop-features";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const featureErr = await requireFeature(shopId, "USED_MOBILES");
    if (featureErr) return featureErr;
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();

    const where: { shopId: number; type: "DEALER" } & { OR?: object[] } = {
      shopId,
      type: "DEALER",
    };

    if (q) {
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { shopName: { contains: q, mode: "insensitive" } },
        { phone: { contains: q } },
        { whatsapp: { contains: q } },
      ];
    }

    const dealers = await prisma.customer.findMany({
      where,
      orderBy: { name: "asc" },
    });
    return NextResponse.json(dealers);
  } catch (error) {
    console.error("[Dealers GET]", error);
    return NextResponse.json({ error: "Failed to fetch dealers" }, { status: 500 });
  }
}
