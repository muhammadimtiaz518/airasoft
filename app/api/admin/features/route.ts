import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";
import { getShopFeatureMap } from "@/lib/shop-features";
import { emitShopDashboardUpdate } from "@/lib/socket-io-server";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/features
 * - No query: list all Feature definitions (for admin UI).
 * - ?shopId=X: get feature toggles for that shop (code -> enabled).
 */
export async function GET(request: NextRequest) {
  try {
    await requireSuperAdmin(request);
    const { searchParams } = new URL(request.url);
    const shopId = searchParams.get("shopId");

    if (shopId) {
      const sid = parseInt(shopId, 10);
      if (Number.isNaN(sid)) {
        return NextResponse.json({ error: "Invalid shopId" }, { status: 400 });
      }
      const map = await getShopFeatureMap(sid);
      return NextResponse.json(map);
    }

    const features = await prisma.feature.findMany({
      orderBy: { id: "asc" },
    });
    return NextResponse.json(features);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Admin Features GET]", error);
    return NextResponse.json(
      { error: "Failed to fetch features" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/admin/features
 * Set feature toggles for a shop. Body: { shopId, features: { POS: true, LUCKY_DRAW: false, ... } }
 */
export async function PATCH(request: NextRequest) {
  try {
    await requireSuperAdmin(request);
    const body = await request.json();
    const { shopId, features: featureMap } = body;

    if (!shopId || typeof featureMap !== "object" || featureMap === null) {
      return NextResponse.json(
        { error: "shopId and features (object) are required" },
        { status: 400 }
      );
    }

    const sid = parseInt(String(shopId), 10);
    if (Number.isNaN(sid)) {
      return NextResponse.json({ error: "Invalid shopId" }, { status: 400 });
    }

    const shop = await prisma.shop.findUnique({ where: { id: sid } });
    if (!shop) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    const featureList = await prisma.feature.findMany();
    for (const f of featureList) {
      const enabled = featureMap[f.code];
      if (typeof enabled !== "boolean") continue;

      await prisma.shopFeature.upsert({
        where: {
          shopId_featureId: { shopId: sid, featureId: f.id },
        },
        create: { shopId: sid, featureId: f.id, enabled },
        update: { enabled },
      });
    }

    const updated = await getShopFeatureMap(sid);
    emitShopDashboardUpdate(sid, { type: "PERMISSION", data: { features: updated } });
    return NextResponse.json(updated);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Admin Features PATCH]", error);
    return NextResponse.json(
      { error: "Failed to update features" },
      { status: 500 }
    );
  }
}
