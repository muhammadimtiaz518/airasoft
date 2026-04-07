import { NextRequest } from "next/server";
import { getPayloadFromRequest } from "./auth";
import { requireShopId } from "./shop-context";

/** Shop-level owner (not platform SUPER_ADMIN). */
export function isOwner(role: string | null | undefined): boolean {
  return role === "OWNER" || role === "SHOP_ADMIN";
}

/**
 * Require OWNER or SHOP_ADMIN. Throws if neither.
 * Use for: delete invoices, change purchase price, edit stock, delete purchases, edit cost price.
 */
export async function requireOwner(request: NextRequest): Promise<{ userId: number; shopId: number }> {
  const payload = await getPayloadFromRequest(request);
  if (!payload) {
    throw new Error("UNAUTHORIZED");
  }
  if (!isOwner(payload.role)) {
    throw new Error("FORBIDDEN_OWNER_ONLY");
  }
  return { userId: payload.userId, shopId: payload.shopId };
}

/** Require OWNER or MANAGER. Staff (CASHIER, TECHNICIAN, SALES) cannot access Khata. */
export async function requireOwnerOrManager(request: NextRequest): Promise<{ userId: number; shopId: number }> {
  const payload = await getPayloadFromRequest(request);
  if (!payload) {
    throw new Error("UNAUTHORIZED");
  }
  const allowed = ["OWNER", "MANAGER", "SHOP_ADMIN"].includes(payload.role);
  if (!allowed) {
    throw new Error("FORBIDDEN_KHATA");
  }
  const shopId = await requireShopId(request);
  return { userId: payload.userId, shopId };
}

/** Roles allowed to check for updates and install updates (admin-only). */
const UPDATE_ADMIN_ROLES = ["OWNER", "SHOP_ADMIN", "ADMIN"] as const;

export function canAccessUpdateSystem(role: string | null | undefined): boolean {
  return UPDATE_ADMIN_ROLES.includes(role as (typeof UPDATE_ADMIN_ROLES)[number]);
}

/** Require admin role for update system. Shop users cannot run Check for Updates or Install. */
export async function requireUpdateAdmin(request: NextRequest): Promise<{ userId: number; shopId: number }> {
  const payload = await getPayloadFromRequest(request);
  if (!payload) {
    throw new Error("UNAUTHORIZED");
  }
  if (!canAccessUpdateSystem(payload.role)) {
    throw new Error("FORBIDDEN_UPDATE_ADMIN_ONLY");
  }
  return { userId: payload.userId, shopId: payload.shopId };
}
