import { NextRequest } from "next/server";
import { getShopIdFromRequest, getPayloadFromRequest } from "./auth";
import { prisma } from "./prisma";

export async function requireShopId(request: NextRequest): Promise<number> {
  const shopId = await getShopIdFromRequest(request);
  if (shopId == null) {
    throw new Error("UNAUTHORIZED");
  }
  return shopId;
}

/**
 * Like requireShopId but validates the shop exists. If the selected shop was deleted
 * or is invalid, falls back to the user's primary shop or first accessible shop.
 * Use for write operations (create/update) to avoid P2003 foreign key errors.
 */
export async function requireValidShopId(request: NextRequest): Promise<number> {
  const shopId = await getShopIdFromRequest(request);
  if (shopId == null) {
    throw new Error("UNAUTHORIZED");
  }
  const shopExists = await prisma.shop.findUnique({ where: { id: shopId }, select: { id: true } });
  if (shopExists) return shopId;

  const payload = await getPayloadFromRequest(request);
  if (!payload) throw new Error("UNAUTHORIZED");

  const primary = await prisma.shop.findUnique({ where: { id: payload.shopId }, select: { id: true } });
  if (primary) return primary.id;

  const first = await prisma.shop.findFirst({
    where: { ownerId: payload.userId, isActive: true },
    select: { id: true },
  });
  if (first) return first.id;

  throw new Error("UNAUTHORIZED");
}
