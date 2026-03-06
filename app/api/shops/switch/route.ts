import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPayloadFromRequest } from "@/lib/auth";
import { CURRENT_SHOP_COOKIE } from "@/lib/auth";

/** POST - Switch current shop (owner only). Sets cookie for subsequent requests. */
export async function POST(request: NextRequest) {
  try {
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const canSwitch = ["OWNER", "SUPER_ADMIN", "SHOP_ADMIN"].includes(payload.role);
    if (!canSwitch) {
      return NextResponse.json({ error: "Only owners can switch shops" }, { status: 403 });
    }

    const body = await request.json();
    const shopId = body.shopId != null ? Number(body.shopId) : NaN;
    if (!Number.isInteger(shopId) || shopId < 1) {
      return NextResponse.json({ error: "Valid shopId required" }, { status: 400 });
    }

    const shop = await prisma.shop.findUnique({
      where: { id: shopId, isActive: true },
      select: { id: true, name: true, ownerId: true },
    });

    if (!shop) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    if (payload.role !== "SUPER_ADMIN" && payload.role !== "SHOP_ADMIN") {
      if (shop.ownerId !== payload.userId) {
        return NextResponse.json({ error: "You do not own this shop" }, { status: 403 });
      }
    }

    const response = NextResponse.json({ success: true, shop: { id: shop.id, name: shop.name } });
    response.cookies.set(CURRENT_SHOP_COOKIE, String(shopId), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("[Shop Switch]", error);
    return NextResponse.json({ error: "Failed to switch shop" }, { status: 500 });
  }
}
