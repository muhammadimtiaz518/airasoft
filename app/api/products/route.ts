import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId, requireValidShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const products = await prisma.product.findMany({
      where: { shopId },
      orderBy: { name: "asc" },
      include: {
        brand: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
        variants: {
          select: {
            id: true,
            sku: true,
            _count: { select: { inventory: true } },
          },
        },
      },
    });
    return NextResponse.json(products);
  } catch (error) {
    console.error("[Products GET]", error);
    return NextResponse.json({ error: "Failed to fetch products" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const shopId = await requireValidShopId(request);
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const brandId = Number(body.brandId);
    const categoryId = Number(body.categoryId);
    const trackIMEI = body.trackIMEI !== false;

    if (!name || !brandId || !categoryId) {
      return NextResponse.json(
        { error: "name, brandId, and categoryId are required" },
        { status: 400 }
      );
    }

    const product = await prisma.product.create({
      data: {
        shopId,
        name,
        brandId,
        categoryId,
        trackIMEI,
      },
      include: {
        brand: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
        variants: {
          select: {
            id: true,
            sku: true,
            _count: { select: { inventory: true } },
          },
        },
      },
    });
    return NextResponse.json(product);
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const err = error as { code?: string };
    if (err.code === "P2003") {
      return NextResponse.json(
        { error: "Selected shop is invalid. Please refresh the page or switch to a valid shop." },
        { status: 400 }
      );
    }
    console.error("[Products POST]", error);
    return NextResponse.json({ error: "Failed to create product" }, { status: 500 });
  }
}
