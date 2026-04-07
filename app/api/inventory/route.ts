import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status"); // IN_STOCK | SOLD
    const variantId = searchParams.get("variantId");
    const productId = searchParams.get("productId");
    const imei = searchParams.get("imei")?.trim();

    const where: {
      shopId: number;
      status?: string;
      variantId?: number;
      variant?: { productId?: number };
      imei?: { contains: string; mode: "insensitive" };
    } = { shopId };
    if (status === "IN_STOCK" || status === "SOLD") {
      where.status = status;
    }
    if (variantId) {
      where.variantId = Number(variantId);
    }
    if (productId) {
      where.variant = { productId: Number(productId) };
    }
    if (imei) {
      where.imei = { contains: imei, mode: "insensitive" };
    }

    const items = await prisma.inventoryItem.findMany({
      where,
      include: {
        variant: {
          select: {
            id: true,
            sku: true,
            ram: true,
            storage: true,
            color: true,
            product: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: [{ variantId: "asc" }, { createdAt: "desc" }],
    });

    return NextResponse.json(items);
  } catch (error) {
    console.error("[Inventory GET]", error);
    return NextResponse.json(
      { error: "Failed to fetch inventory" },
      { status: 500 }
    );
  }
}
