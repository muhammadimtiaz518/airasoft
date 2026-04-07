import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);

    const payments = await prisma.dealerLedger.findMany({
      where: { shopId, referenceType: "PAYMENT", credit: { gt: 0 } },
      orderBy: { date: "desc" },
      take: 10,
      include: {
        dealer: { select: { id: true, name: true, shopName: true } },
      },
    });

    const recent = payments.map((p) => ({
      id: p.id,
      dealerName: p.dealer.name,
      shopName: p.dealer.shopName,
      amount: p.credit,
      date: p.date.toISOString().slice(0, 10),
      description: p.description,
    }));

    return NextResponse.json(recent);
  } catch (error) {
    console.error("[Dealers Recent Payments]", error);
    return NextResponse.json(
      { error: "Failed to fetch recent payments" },
      { status: 500 }
    );
  }
}
