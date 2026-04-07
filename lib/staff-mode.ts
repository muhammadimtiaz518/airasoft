/**
 * Production staff mode: JWT role === "STAFF" only (simple POS + history).
 * Edge-safe for middleware — no Prisma.
 */

/** Binary model: staff accounts use Prisma role "STAFF". */
export function isStaff(role: string | null | undefined): boolean {
  return role === "STAFF";
}

/** Shop-level elevated roles (not platform SUPER_ADMIN). */
export function isShopAdminRole(role: string | null | undefined): boolean {
  if (!role) return false;
  return ["OWNER", "SHOP_ADMIN", "MANAGER"].includes(role);
}

/**
 * Pages a STAFF user may open (allowlist). Everything else redirects away from admin UI.
 * Excludes staff management: `/staff`, `/staff/new`, `/staff/[id]`, `/staff/permissions`, etc.
 */
export const STAFF_APP_ALLOWED_PREFIXES = [
  "/staff/dashboard",
  "/staff/pos",
  "/staff/history",
  "/staff/profile",
  "/staff/notifications",
  "/staff/settings",
  "/staff/account",
  "/staff/performance",
  "/staff/tasks",
  "/staff/leaderboard",
  "/staff/monthly-report",
  "/staff/monitoring",
  "/staff/attendance",
  "/staff/activity",
  "/staff/expenses",
] as const;

export function isStaffAppAllowedPath(pathname: string): boolean {
  const p =
    pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  if (p.startsWith("/print/")) return true;
  if (p === "/activate" || p.startsWith("/activate/")) return true;
  if (p.startsWith("/stock-audit/")) return true;
  return STAFF_APP_ALLOWED_PREFIXES.some((prefix) => p === prefix || p.startsWith(`${prefix}/`));
}

/** Default landing when a STAFF user hits a blocked route. */
export function staffAppRedirectPath(pathname: string): string {
  if (pathname === "/pos" || pathname.startsWith("/pos/")) return "/staff/pos";
  if (pathname === "/sales" || pathname.startsWith("/sales/")) {
    const m = pathname.match(/^\/sales\/(\d+)(?:\/|$)/);
    if (m) return `/staff/history/${m[1]}`;
    return "/staff/history";
  }
  if (pathname === "/profile" || pathname.startsWith("/profile/")) return "/staff/profile";
  if (pathname === "/notifications" || pathname.startsWith("/notifications/")) {
    return "/staff/notifications";
  }
  return "/staff/pos";
}

/** Blocked for STAFF on API (403). */
export function staffModeBlockedApiPath(pathname: string): boolean {
  if (pathname.startsWith("/api/admin")) return true;
  if (pathname.startsWith("/api/reports")) return true;
  if (pathname.includes("/wholesale")) return true;
  return false;
}
