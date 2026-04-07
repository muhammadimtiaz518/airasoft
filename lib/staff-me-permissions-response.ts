import type { StaffPosPermissions } from "@/lib/staff-pos-permissions-shared";

/** JSON shape for GET /api/staff/me/permissions and Socket.IO STAFF_PERMISSION_UPDATE payloads. */
export type StaffMePermissionsResponse = {
  userId: number;
  canSell: boolean;
  canViewHistory: boolean;
  canGiveDiscount: boolean;
  /** Mirrors canViewCostPrice (contract name for clients). */
  canViewPrice: boolean;
  canViewCostPrice: boolean;
  maxDiscountPercent: number;
};

export function staffPosPermissionsToMeResponse(p: StaffPosPermissions): StaffMePermissionsResponse {
  return {
    userId: p.userId,
    canSell: p.canSell,
    canViewHistory: p.canViewHistory,
    canGiveDiscount: p.canGiveDiscount,
    canViewPrice: p.canViewCostPrice,
    canViewCostPrice: p.canViewCostPrice,
    maxDiscountPercent: p.maxDiscountPercent,
  };
}

/** Normalize API or socket JSON into StaffPosPermissions (supports legacy responses without canViewPrice). */
export function parseStaffPermissionsFromApiJson(data: unknown): StaffPosPermissions | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const o = data as Record<string, unknown>;
  if (typeof o.userId !== "number" || !Number.isFinite(o.userId)) return null;

  const cost =
    typeof o.canViewCostPrice === "boolean"
      ? o.canViewCostPrice
      : typeof o.canViewPrice === "boolean"
        ? o.canViewPrice
        : false;

  const maxPct =
    typeof o.maxDiscountPercent === "number" && Number.isFinite(o.maxDiscountPercent)
      ? Math.min(100, Math.max(0, o.maxDiscountPercent))
      : 100;

  return {
    userId: o.userId,
    canSell: typeof o.canSell === "boolean" ? o.canSell : false,
    canViewHistory: typeof o.canViewHistory === "boolean" ? o.canViewHistory : false,
    canGiveDiscount: typeof o.canGiveDiscount === "boolean" ? o.canGiveDiscount : false,
    canViewCostPrice: cost === true,
    maxDiscountPercent: maxPct,
  };
}
