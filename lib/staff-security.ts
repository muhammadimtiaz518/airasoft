import { NextRequest } from "next/server";
import { getPayloadFromRequest } from "./auth";
import { requireShopId } from "./shop-context";

/** Only OWNER and SUPER_ADMIN can perform sensitive actions. */
export function isOwner(role: string | null | undefined): boolean {
  return role === "OWNER" || role === "SUPER_ADMIN";
}

/**
 * Require OWNER role. Throws if not OWNER/SUPER_ADMIN.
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
  const allowed = ["OWNER", "MANAGER", "SUPER_ADMIN", "SHOP_ADMIN"].includes(payload.role);
  if (!allowed) {
    throw new Error("FORBIDDEN_KHATA");
  }
  const shopId = await requireShopId(request);
  return { userId: payload.userId, shopId };
}
