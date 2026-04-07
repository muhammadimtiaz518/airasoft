/**
 * Role zones (middleware-safe, no Prisma):
 * - Platform: `/admin/*` — JWT role SUPER_ADMIN only (plus `/admin/login` for sign-in).
 * - Shop ERP: `/dashboard`, `/pos`, `/settings`, … — shop roles; SUPER_ADMIN must not use these URLs.
 * - Staff mobile: strict JWT STAFF + allowlisted `/staff/*` prefixes (see `lib/staff-mode.ts`).
 */

import { ROLES } from "@/lib/admin-context";

export function isPlatformSuperAdmin(role: string | null | undefined): boolean {
  return role === ROLES.SUPER_ADMIN;
}

export const PLATFORM_UI_PREFIX = "/admin";

export function normalizeRoutePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) return pathname.slice(0, -1);
  return pathname;
}

export function isPlatformUiPath(pathname: string): boolean {
  const p = normalizeRoutePath(pathname);
  return p === PLATFORM_UI_PREFIX || p.startsWith(`${PLATFORM_UI_PREFIX}/`);
}

/** Public platform sign-in page (still under `/admin`). */
export function isPlatformLoginPath(pathname: string): boolean {
  const p = normalizeRoutePath(pathname);
  return p === "/admin/login" || p.startsWith("/admin/login/");
}

/** OWNER / SHOP_ADMIN / legacy ADMIN — desktop shop ERP, not staff-mobile shell. */
export const OWNER_STYLE_SHOP_ROLES = ["OWNER", "SHOP_ADMIN", "ADMIN"] as const;

export function isOwnerStyleShopRole(role: string | null | undefined): boolean {
  if (!role) return false;
  return (OWNER_STYLE_SHOP_ROLES as readonly string[]).includes(role);
}

/**
 * Default landing when redirecting out of the wrong zone (must match `dashboardPathForRole` intent).
 */
export function shopZoneHomePath(role: string): string {
  const r = role.trim().toUpperCase();
  if (r === "MANAGER" || r === "CASHIER" || r === "SALES" || r === "TECHNICIAN") {
    return "/staff/dashboard";
  }
  if (r === "STAFF") {
    return "/staff/pos";
  }
  return "/dashboard";
}
