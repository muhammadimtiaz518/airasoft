import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status"); // EXCHANGE_STOCK | RESOLD | REPAIRED | DISCARDED

    const where: { shopId: number; status?: string } = { shopId };
    if (status && ["EXCHANGE_STOCK", "RESOLD", "REPAIRED", "DISCARDED"].includes(status)) {
      where.status = status;
    }

    const items = await prisma.exchangeItem.findMany({
      where,
      include: {
        sale: { select: { invoiceNo: true, date: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(items);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Exchange Items GET]", error);
    return NextResponse.json({ error: "Failed to fetch exchange items" }, { status: 500 });
  }
}
