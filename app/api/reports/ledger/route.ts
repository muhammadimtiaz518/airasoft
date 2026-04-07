import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const entityType = request.nextUrl.searchParams.get("entityType");
    const entityId = request.nextUrl.searchParams.get("entityId");
    const from = request.nextUrl.searchParams.get("from");
    const to = request.nextUrl.searchParams.get("to");

    const where: Record<string, unknown> = { shopId };

    if (entityType) {
      const valid = ["CUSTOMER", "DEALER", "SUPPLIER"];
      if (!valid.includes(entityType)) {
        return NextResponse.json({ error: "Invalid entityType" }, { status: 400 });
      }
      where.entityType = entityType;
    }

    if (entityId) where.entityId = entityId;

    if (from || to) {
      where.date = {};
      if (from) (where.date as Record<string, Date>).gte = new Date(from);
      if (to) {
        const toDate = new Date(to);
        toDate.setHours(23, 59, 59, 999);
        (where.date as Record<string, Date>).lte = toDate;
      }
    }

    const entries = await prisma.ledger.findMany({
      where,
      orderBy: [{ date: "asc" }, { id: "asc" }],
    });

    return NextResponse.json({ entries });
  } catch (error) {
    console.error("[Reports Ledger]", error);
    return NextResponse.json(
      { error: "Failed to fetch ledger report" },
      { status: 500 }
    );
  }
}
