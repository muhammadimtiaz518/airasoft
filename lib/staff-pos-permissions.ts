import { prisma } from "@/lib/prisma";
import { resolveStaffUiPermissions } from "@/lib/staff-ui-permissions";
import {
  defaultStaffPosPermissions,
  sanitizeStaffPosPermissionsInput,
  type StaffPosPermissions,
} from "@/lib/staff-pos-permissions-shared";

export type { StaffPosPermissions } from "@/lib/staff-pos-permissions-shared";
export {
  defaultStaffPosPermissions,
  sanitizeStaffPosPermissionsInput,
  maxDiscountAmountForSubtotal,
} from "@/lib/staff-pos-permissions-shared";

/** Exported for API routes (sales, history, middleware checks). */
export function posPermissionBypassRole(role: string): boolean {
  return ["OWNER", "SHOP_ADMIN", "MANAGER"].includes(role);
}

function parseStored(raw: unknown): Partial<Omit<StaffPosPermissions, "userId">> {
  const s = sanitizeStaffPosPermissionsInput(raw);
  if (s === undefined) return {};
  if (s === null) return defaultStaffPosPermissions();
  return s;
}

/**
 * Effective POS permissions: per-user JSON ∩ shop staff UI toggles (sell / history / cost).
 * Managers+ bypass per-user row and get full access.
 */
export async function getEffectiveStaffPosPermissions(
  userId: number,
  shopId: number,
  role: string
): Promise<StaffPosPermissions> {
  if (posPermissionBypassRole(role)) {
    return {
      userId,
      canSell: true,
      canViewHistory: true,
      canGiveDiscount: true,
      canViewCostPrice: true,
      maxDiscountPercent: 100,
    };
  }

  const [user, shopUi] = await Promise.all([
    prisma.user.findFirst({
      where: { id: userId, shopId },
      select: { staffPosPermissions: true },
    }),
    resolveStaffUiPermissions(shopId, role),
  ]);

  const base = defaultStaffPosPermissions();
  const partial = parseStored(user?.staffPosPermissions ?? undefined);
  const merged = { ...base, ...partial };

  return {
    userId,
    canSell: merged.canSell !== false && shopUi.canSell !== false,
    canViewHistory: merged.canViewHistory !== false && shopUi.canViewHistory !== false,
    canGiveDiscount: merged.canGiveDiscount !== false,
    canViewCostPrice: merged.canViewCostPrice === true && shopUi.canViewCostPrice === true,
    maxDiscountPercent:
      typeof merged.maxDiscountPercent === "number" && Number.isFinite(merged.maxDiscountPercent)
        ? Math.min(100, Math.max(0, merged.maxDiscountPercent))
        : 100,
  };
}
