import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId, requireValidShopId } from "@/lib/shop-context";
import { requireOwnerOrManager } from "@/lib/staff-security";

export const dynamic = "force-dynamic";

/**
 * GET /api/accessories/bundles - List bundles for shop
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const bundles = await prisma.accessoryBundle.findMany({
      where: { shopId },
      include: {
        items: {
          include: {
            accessory: { select: { id: true, name: true, salePrice: true } },
          },
        },
      },
      orderBy: { name: "asc" },
    });
    return NextResponse.json(bundles);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Bundles GET]", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

/**
 * POST /api/accessories/bundles - Create bundle (Owner/Manager)
 */
export async function POST(request: NextRequest) {
  try {
    await requireOwnerOrManager(request);
    const shopId = await requireValidShopId(request);
    const body = await request.json();
    const { name, bundlePrice, items } = body;

    if (!name || bundlePrice == null || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "name, bundlePrice, and items (array) required" },
        { status: 400 }
      );
    }

    const price = Number(bundlePrice) || 0;
    if (price < 0) {
      return NextResponse.json({ error: "bundlePrice must be >= 0" }, { status: 400 });
    }

    const bundle = await prisma.accessoryBundle.create({
      data: {
        shopId,
        name: String(name).trim(),
        bundlePrice: price,
        items: {
          create: items.map((i: { accessoryProductId: number; quantity?: number }) => ({
            accessoryProductId: Number(i.accessoryProductId),
            quantity: Math.max(1, Number(i.quantity) || 1),
          })),
        },
      },
      include: {
        items: {
          include: {
            accessory: { select: { id: true, name: true, salePrice: true } },
          },
        },
      },
    });
    return NextResponse.json(bundle);
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN_KHATA" || msg === "FORBIDDEN_OWNER_ONLY") {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }
    console.error("[Bundles POST]", error);
    return NextResponse.json({ error: "Failed to create bundle" }, { status: 500 });
  }
}
