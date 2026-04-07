import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPayloadFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** GET - List shops for current user. Owner sees their shops; staff sees their single shop. */
export async function GET(request: NextRequest) {
  try {
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (payload.role === "SUPER_ADMIN") {
      const shops = await prisma.shop.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true, address: true, city: true },
      });
      return NextResponse.json(shops);
    }

    if (["OWNER", "SHOP_ADMIN"].includes(payload.role)) {
      const shops = await prisma.shop.findMany({
        where: {
          OR: [{ ownerId: payload.userId }, { id: payload.shopId }],
          isActive: true,
        },
        orderBy: { name: "asc" },
        select: { id: true, name: true, address: true, city: true },
      });
      return NextResponse.json(shops);
    }

    const shop = await prisma.shop.findUnique({
      where: { id: payload.shopId, isActive: true },
      select: { id: true, name: true, address: true, city: true },
    });
    return NextResponse.json(shop ? [shop] : []);
  } catch (error) {
    console.error("[Shops GET]", error);
    return NextResponse.json({ error: "Failed to fetch shops" }, { status: 500 });
  }
}
