/**
 * Client-safe staff UI visibility flags (main PC controls what staff see in the app).
 * No Prisma / server-only imports.
 */

export const STAFF_UI_PERMISSION_KEYS = [
  "canSell",
  "canViewSales",
  "canViewHistory",
  "canViewReports",
  "canViewCostPrice",
] as const;

export type StaffUiPermissionKey = (typeof STAFF_UI_PERMISSION_KEYS)[number];

export type StaffUiPermissions = Record<StaffUiPermissionKey, boolean>;

export function defaultStaffUiPermissions(): StaffUiPermissions {
  return {
    canSell: true,
    canViewSales: false,
    canViewHistory: true,
    canViewReports: false,
    canViewCostPrice: false,
  };
}

/** Roles that ignore shop UI toggles (full access). */
export function bypassesStaffUiControls(role: string): boolean {
  return ["OWNER", "SHOP_ADMIN", "MANAGER"].includes(role);
}

/** Owner-tier roles: all UI flags on, including cost (used server-side when bypassing shop toggles). */
export function fullStaffUiPermissionsForBypass(): StaffUiPermissions {
  return {
    canSell: true,
    canViewSales: true,
    canViewHistory: true,
    canViewReports: true,
    canViewCostPrice: true,
  };
}

export function sanitizeStaffUiPermissionsInput(body: unknown): Partial<StaffUiPermissions> | undefined {
  if (!body || typeof body !== "object" || Array.isArray(body)) return undefined;
  const o = body as Record<string, unknown>;
  const out: Partial<StaffUiPermissions> = {};
  for (const k of STAFF_UI_PERMISSION_KEYS) {
    if (typeof o[k] === "boolean") (out as Record<string, boolean>)[k] = o[k] as boolean;
  }
  return Object.keys(out).length ? out : undefined;
}
