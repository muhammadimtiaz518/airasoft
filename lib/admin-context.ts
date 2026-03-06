import { NextRequest } from "next/server";
import { getPayloadFromRequest } from "./auth";

/** Role hierarchy: SUPER_ADMIN (platform) > SHOP_ADMIN (shop) > STAFF */
export const ROLES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  SHOP_ADMIN: "SHOP_ADMIN",
  STAFF: "STAFF",
} as const;

export function isSuperAdmin(role: string | null | undefined): boolean {
  return role === ROLES.SUPER_ADMIN;
}

export async function requireSuperAdmin(request: NextRequest): Promise<{ userId: number; shopId: number }> {
  const payload = await getPayloadFromRequest(request);
  if (!payload) {
    throw new Error("UNAUTHORIZED");
  }
  if (!isSuperAdmin(payload.role)) {
    throw new Error("FORBIDDEN");
  }
  return { userId: payload.userId, shopId: payload.shopId };
}

/** @deprecated Use requireSuperAdmin for admin panel. Kept for backward compat. */
export async function requireAdmin(request: NextRequest): Promise<{ userId: number; shopId: number }> {
  return requireSuperAdmin(request);
}
