import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { assertStaffFeaturePermission } from "@/lib/staff-feature-permissions";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const id = Number((await params).id);
    const product = await prisma.accessoryProduct.findFirst({
      where: { id, shopId },
      include: { category: true },
    });
    if (!product) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(product);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const permErr = await assertStaffFeaturePermission(request, shopId, "stockEdit");
    if (permErr) return permErr;
    const id = Number((await params).id);
    const body = await request.json();

    const product = await prisma.accessoryProduct.findFirst({ where: { id, shopId } });
    if (!product) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const updates: Record<string, unknown> = {};
    if (body.name !== undefined) updates.name = String(body.name);
    if (body.categoryId !== undefined) updates.categoryId = Number(body.categoryId);
    if (body.purchasePrice !== undefined) updates.purchasePrice = parseFloat(body.purchasePrice) || 0;
    if (body.salePrice !== undefined) updates.salePrice = parseFloat(body.salePrice) || 0;
    if (body.stockQuantity !== undefined) updates.stockQuantity = parseInt(body.stockQuantity, 10) || 0;
    if (body.lowStockAlert !== undefined) updates.lowStockAlert = parseInt(body.lowStockAlert, 10) || 3;

    const updated = await prisma.accessoryProduct.update({
      where: { id },
      data: updates as object,
      include: { category: true },
    });
    return NextResponse.json(updated);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(_request);
    const payload = await getPayloadFromRequest(_request);
    const { blockIfDemoWrites } = await import("@/lib/demo-shop-restrictions");
    const demoBlock = await blockIfDemoWrites(shopId, payload);
    if (demoBlock) return demoBlock;

    const id = Number((await params).id);
    const product = await prisma.accessoryProduct.findFirst({ where: { id, shopId } });
    if (!product) return NextResponse.json({ error: "Not found" }, { status: 404 });
    await prisma.accessoryProduct.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
