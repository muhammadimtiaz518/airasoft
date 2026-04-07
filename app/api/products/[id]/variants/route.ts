import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const productId = Number((await params).id);
    if (!productId) {
      return NextResponse.json({ error: "Invalid product id" }, { status: 400 });
    }

    const product = await prisma.product.findFirst({
      where: { id: productId, shopId },
    });
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const variants = await prisma.productVariant.findMany({
      where: { productId },
      include: {
        _count: { select: { inventory: true } },
        priceHistory: { orderBy: { createdAt: "desc" }, take: 10 },
      },
    });
    return NextResponse.json(variants);
  } catch (error) {
    console.error("[Product Variants GET]", error);
    return NextResponse.json({ error: "Failed to fetch variants" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const productId = Number((await params).id);
    if (!productId) {
      return NextResponse.json({ error: "Invalid product id" }, { status: 400 });
    }

    const product = await prisma.product.findFirst({
      where: { id: productId, shopId },
    });
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const body = await request.json();
    const sku = String(body.sku ?? "").trim();
    const ram = body.ram ? String(body.ram).trim() : null;
    const storage = body.storage ? String(body.storage).trim() : null;
    const color = body.color ? String(body.color).trim() : null;
    const defaultPurchasePrice = Number(body.defaultPurchasePrice) || 0;
    const defaultSalePrice = Number(body.defaultSalePrice) || 0;
    const walkInPrice =
      body.walkInPrice != null && body.walkInPrice !== "" ? Number(body.walkInPrice) : null;
    const dealerPrice =
      body.dealerPrice != null && body.dealerPrice !== "" ? Number(body.dealerPrice) : null;
    const vipDealerPrice =
      body.vipDealerPrice != null && body.vipDealerPrice !== "" ? Number(body.vipDealerPrice) : null;

    if (!sku) {
      return NextResponse.json({ error: "SKU is required" }, { status: 400 });
    }

    const variant = await prisma.$transaction(async (tx) => {
      const v = await tx.productVariant.create({
        data: {
          productId,
          sku,
          ram,
          storage,
          color,
          defaultPurchasePrice,
          defaultSalePrice,
          walkInPrice: walkInPrice ?? defaultSalePrice,
          dealerPrice: dealerPrice ?? defaultSalePrice,
          vipDealerPrice: vipDealerPrice ?? null,
        },
      });
      await tx.priceHistory.create({
        data: {
          variantId: v.id,
          purchasePrice: defaultPurchasePrice,
          salePrice: defaultSalePrice,
        },
      });
      return v;
    });

    return NextResponse.json(variant);
  } catch (error) {
    console.error("[Product Variants POST]", error);
    const err = error as { code?: string };
    if (err.code === "P2002") {
      return NextResponse.json({ error: "SKU already exists" }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to create variant" }, { status: 500 });
  }
}
