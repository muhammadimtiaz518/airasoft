import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

// GET /api/parties?partyType=SUPPLIER|CUSTOMER|DEALER&q=search
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const partyType = request.nextUrl.searchParams.get("partyType");
    const q = request.nextUrl.searchParams.get("q")?.trim().toLowerCase() ?? "";

    const validTypes = ["SUPPLIER", "CUSTOMER", "DEALER"];
    if (!partyType || !validTypes.includes(partyType)) {
      return NextResponse.json(
        { error: "partyType must be SUPPLIER, CUSTOMER, or DEALER" },
        { status: 400 }
      );
    }

    if (partyType === "SUPPLIER") {
      const suppliers = await prisma.supplier.findMany({
        where: { shopId, ...(q ? { name: { contains: q, mode: "insensitive" as const } } : {}) },
        orderBy: { name: "asc" },
        take: 20,
        select: { id: true, name: true },
      });
      return NextResponse.json({ parties: suppliers });
    }

    if (partyType === "CUSTOMER") {
      const customers = await prisma.customer.findMany({
        where: { shopId, ...(q ? { name: { contains: q, mode: "insensitive" as const } } : {}) },
        orderBy: { name: "asc" },
        take: 20,
        select: { id: true, name: true },
      });
      return NextResponse.json({ parties: customers });
    }

    if (partyType === "DEALER") {
      const dealers = await prisma.dealer.findMany({
        where: q ? { name: { contains: q, mode: "insensitive" } } : undefined,
        orderBy: { name: "asc" },
        take: 20,
        select: { id: true, name: true },
      });
      return NextResponse.json({ parties: dealers });
    }

    return NextResponse.json({ parties: [] });
  } catch (error) {
    console.error("[Parties GET]", error);
    return NextResponse.json(
      { error: "Failed to fetch parties" },
      { status: 500 }
    );
  }
}
