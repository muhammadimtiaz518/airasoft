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
 *
 * Resolution matches GET /api/auth/me so staff routes (e.g. /api/staff/permissions) do not
 * 401 when the JWT/cookie shop is stale but the user row still points at a valid shop.
 */
export async function requireValidShopId(request: NextRequest): Promise<number> {
  const payload = await getPayloadFromRequest(request);
  if (!payload) {
    throw new Error("UNAUTHORIZED");
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { shopId: true },
  });
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }

  const fromSession = await getShopIdFromRequest(request);
  const effective =
    fromSession != null && fromSession > 0 ? fromSession : user.shopId > 0 ? user.shopId : null;
  if (effective == null || effective <= 0) {
    throw new Error("UNAUTHORIZED");
  }

  const shopExists = await prisma.shop.findUnique({
    where: { id: effective },
    select: { id: true },
  });
  if (shopExists) return effective;

  const primaryExists = await prisma.shop.findUnique({
    where: { id: user.shopId },
    select: { id: true },
  });
  if (primaryExists) return user.shopId;

  const firstShop = await prisma.shop.findFirst({
    where: {
      OR: [{ id: user.shopId }, { ownerId: payload.userId }],
      isActive: true,
    },
    select: { id: true },
  });
  if (firstShop) return firstShop.id;

  throw new Error("UNAUTHORIZED");
}
