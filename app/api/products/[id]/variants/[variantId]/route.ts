import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { requireOwner } from "@/lib/staff-security";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; variantId: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const { id: productId, variantId } = await params;
    const variantIdNum = Number(variantId);
    if (!variantIdNum) {
      return NextResponse.json({ error: "Invalid variant id" }, { status: 400 });
    }

    const product = await prisma.product.findFirst({
      where: { id: Number(productId), shopId },
    });
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const variant = await prisma.productVariant.findFirst({
      where: { id: variantIdNum, productId: product.id },
    });
    if (!variant) {
      return NextResponse.json({ error: "Variant not found" }, { status: 404 });
    }

    const body = await request.json();
    const updates: {
      walkInPrice?: number | null;
      dealerPrice?: number | null;
      vipDealerPrice?: number | null;
      defaultSalePrice?: number;
      defaultPurchasePrice?: number;
    } = {};

    if (body.walkInPrice !== undefined)
      updates.walkInPrice = body.walkInPrice == null || body.walkInPrice === "" ? null : Number(body.walkInPrice);
    if (body.dealerPrice !== undefined)
      updates.dealerPrice = body.dealerPrice == null || body.dealerPrice === "" ? null : Number(body.dealerPrice);
    if (body.vipDealerPrice !== undefined)
      updates.vipDealerPrice = body.vipDealerPrice == null || body.vipDealerPrice === "" ? null : Number(body.vipDealerPrice);
    if (body.defaultSalePrice !== undefined) updates.defaultSalePrice = Number(body.defaultSalePrice) || 0;
    if (body.defaultPurchasePrice !== undefined) {
      await requireOwner(request);
      updates.defaultPurchasePrice = Number(body.defaultPurchasePrice) || 0;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No updates provided" }, { status: 400 });
    }

    const updated = await prisma.productVariant.update({
      where: { id: variantIdNum },
      data: updates,
    });
    return NextResponse.json(updated);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((error as Error).message === "FORBIDDEN_OWNER_ONLY") {
      return NextResponse.json(
        { error: "Only owners can change purchase price." },
        { status: 403 }
      );
    }
    console.error("[Variant PATCH]", error);
    return NextResponse.json({ error: "Failed to update variant" }, { status: 500 });
  }
}
