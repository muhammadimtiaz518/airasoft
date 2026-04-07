/**
 * Client-safe types for per-user POS permissions (no Prisma).
 */

export type StaffPosPermissions = {
  userId: number;
  canSell: boolean;
  canViewHistory: boolean;
  canGiveDiscount: boolean;
  canViewCostPrice: boolean;
  /** 0–100; cap applied to pre-discount sale subtotal */
  maxDiscountPercent: number;
};

export function defaultStaffPosPermissions(): Omit<StaffPosPermissions, "userId"> {
  return {
    canSell: true,
    canViewHistory: true,
    canGiveDiscount: true,
    canViewCostPrice: false,
    maxDiscountPercent: 100,
  };
}

export function sanitizeStaffPosPermissionsInput(body: unknown): Partial<
  Omit<StaffPosPermissions, "userId">
> | null {
  if (body === null) return null;
  if (!body || typeof body !== "object" || Array.isArray(body)) return undefined;
  const o = body as Record<string, unknown>;
  const out: Partial<Omit<StaffPosPermissions, "userId">> = {};
  if (typeof o.canSell === "boolean") out.canSell = o.canSell;
  if (typeof o.canViewHistory === "boolean") out.canViewHistory = o.canViewHistory;
  if (typeof o.canGiveDiscount === "boolean") out.canGiveDiscount = o.canGiveDiscount;
  if (typeof o.canViewCostPrice === "boolean") out.canViewCostPrice = o.canViewCostPrice;
  if (typeof o.maxDiscountPercent === "number" && Number.isFinite(o.maxDiscountPercent)) {
    out.maxDiscountPercent = Math.min(100, Math.max(0, o.maxDiscountPercent));
  }
  return Object.keys(out).length ? out : undefined;
}

/** Max discount amount allowed on a pre-discount subtotal (client + server). */
export function maxDiscountAmountForSubtotal(
  subtotalBeforeDiscount: number,
  maxDiscountPercent: number
): number {
  const s = Math.max(0, subtotalBeforeDiscount);
  const p = Math.min(100, Math.max(0, maxDiscountPercent));
  return Math.round(s * (p / 100) * 100) / 100;
}
