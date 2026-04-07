import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const shopId = await requireShopId(req);
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type");
    const q = (searchParams.get("q") || "").trim();

    if (!type) return NextResponse.json([]);

    const baseWhere = q ? { name: { contains: q, mode: "insensitive" as const } } : {};

    if (type === "SUPPLIER") {
      const suppliers = await prisma.supplier.findMany({
        where: { shopId, ...baseWhere },
        orderBy: { name: "asc" },
        take: 20,
        select: { id: true, name: true },
      });
      return NextResponse.json(suppliers);
    }

    if (type === "CUSTOMER") {
      const customers = await prisma.customer.findMany({
        where: { shopId, ...baseWhere },
        orderBy: { name: "asc" },
        take: 20,
        select: { id: true, name: true },
      });
      return NextResponse.json(customers);
    }

    if (type === "DEALER") {
      const dealers = await prisma.dealer.findMany({
        where: baseWhere,
        orderBy: { name: "asc" },
        take: 20,
        select: { id: true, name: true },
      });
      return NextResponse.json(dealers);
    }

    return NextResponse.json([]);
  } catch (error) {
    console.error("SEARCH PARTY ERROR:", error);
    return NextResponse.json([], { status: 500 });
  }
}
