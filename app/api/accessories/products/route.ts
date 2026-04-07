import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId, requireValidShopId } from "@/lib/shop-context";
import { api500 } from "@/lib/api-errors";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const categoryId = searchParams.get("categoryId");
    const lowStock = searchParams.get("lowStock") === "true";

    const where: { shopId: number; categoryId?: number } = { shopId };
    if (categoryId) where.categoryId = parseInt(categoryId, 10);

    let products = await prisma.accessoryProduct.findMany({
      where,
      orderBy: { name: "asc" },
      include: {
        category: { select: { id: true, name: true } },
      },
    });

    if (lowStock) {
      products = products.filter((p: { stockQuantity: number; lowStockAlert: number }) => p.stockQuantity <= p.lowStockAlert);
    }

    return NextResponse.json(products);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return api500(error, "Something went wrong. Please try again.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const shopId = await requireValidShopId(request);
    const body = await request.json();
    const { name, categoryId, purchasePrice, salePrice, stockQuantity = 0, lowStockAlert = 3 } = body;

    if (!name || !String(name).trim()) {
      return NextResponse.json({ error: "Product name is required." }, { status: 400 });
    }
    const catId = Number(categoryId);
    if (!Number.isInteger(catId) || catId < 1) {
      return NextResponse.json({ error: "Please select a category." }, { status: 400 });
    }
    const purchase = parseFloat(purchasePrice);
    const sale = parseFloat(salePrice);
    if (!Number.isFinite(purchase) || purchase < 0) {
      return NextResponse.json({ error: "Purchase price must be zero or greater." }, { status: 400 });
    }
    if (!Number.isFinite(sale) || sale < 0) {
      return NextResponse.json({ error: "Sale price must be zero or greater." }, { status: 400 });
    }

    const product = await prisma.accessoryProduct.create({
      data: {
        shopId,
        categoryId: catId,
        name: String(name),
        purchasePrice: purchase,
        salePrice: sale,
        stockQuantity: parseInt(stockQuantity, 10) || 0,
        lowStockAlert: parseInt(lowStockAlert, 10) || 3,
      },
      include: {
        category: { select: { id: true, name: true } },
      },
    });
    return NextResponse.json(product);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const err = error as { code?: string };
    if (err.code === "P2003") {
      return NextResponse.json(
        { error: "Selected shop is invalid. Please refresh the page or switch to a valid shop." },
        { status: 400 }
      );
    }
    return api500(error, "Something went wrong. Please try again.");
  }
}
