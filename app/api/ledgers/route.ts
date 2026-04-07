import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

// GET /api/ledgers?entityType=CUSTOMER|DEALER|SUPPLIER&entityId=xxx&from=...&to=...
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const entityType = request.nextUrl.searchParams.get("entityType");
    const entityId = request.nextUrl.searchParams.get("entityId");
    const from = request.nextUrl.searchParams.get("from");
    const to = request.nextUrl.searchParams.get("to");

    if (!entityType || !entityId) {
      return NextResponse.json(
        { error: "entityType and entityId are required" },
        { status: 400 }
      );
    }

    const validTypes = ["CUSTOMER", "DEALER", "SUPPLIER"];
    if (!validTypes.includes(entityType)) {
      return NextResponse.json(
        { error: "entityType must be CUSTOMER, DEALER, or SUPPLIER" },
        { status: 400 }
      );
    }

    const where: Record<string, unknown> = { shopId, entityType, entityId };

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
    console.error("[Ledgers GET]", error);
    return NextResponse.json(
      { error: "Failed to fetch ledger entries" },
      { status: 500 }
    );
  }
}
