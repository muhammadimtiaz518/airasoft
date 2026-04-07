import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const brands = await prisma.brand.findMany({
      where: { shopId },
      orderBy: { name: "asc" },
      include: { _count: { select: { products: true } } },
    });
    return NextResponse.json(brands);
  } catch (error) {
    console.error("[Brands GET]", error);
    return NextResponse.json({ error: "Failed to fetch brands" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }
    const brand = await prisma.brand.create({ data: { shopId, name } });
    return NextResponse.json(brand);
  } catch (error) {
    console.error("[Brands POST]", error);
    const err = error as { code?: string };
    if (err.code === "P2002") {
      return NextResponse.json({ error: "Brand name already exists" }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to create brand" }, { status: 500 });
  }
}
