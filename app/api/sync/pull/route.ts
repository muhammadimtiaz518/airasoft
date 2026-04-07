import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isCloud } from "@/lib/app-mode";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (!isCloud()) {
    return NextResponse.json({ error: "Sync pull only available in cloud mode" }, { status: 400 });
  }
  try {
    const shopId = request.nextUrl.searchParams.get("shopId");
    const since = request.nextUrl.searchParams.get("since");
    if (!shopId) {
      return NextResponse.json({ error: "shopId required" }, { status: 400 });
    }
    const sid = Number(shopId);
    const sinceDate = since ? new Date(since) : new Date(0);

    const [sales, customers, inventoryItems] = await Promise.all([
      prisma.sale.findMany({
        where: { shopId: sid, createdAt: { gte: sinceDate } },
        include: {
          lines: { include: { variant: true, inventory: true } },
          customer: true,
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.customer.findMany({
        where: { shopId: sid, updatedAt: { gte: sinceDate } },
        orderBy: { updatedAt: "asc" },
      }),
      prisma.inventoryItem.findMany({
        where: { shopId: sid, createdAt: { gte: sinceDate } },
        include: { variant: true },
        orderBy: { createdAt: "asc" },
      }),
    ]);

    return NextResponse.json({
      shopId: sid,
      since: sinceDate.toISOString(),
      pulledAt: new Date().toISOString(),
      sales,
      customers,
      inventoryItems,
    });
  } catch (e) {
    console.error("[sync/pull]", e);
    return NextResponse.json({ error: "Sync pull failed" }, { status: 500 });
  }
}
