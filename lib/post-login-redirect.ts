/**
 * Client-safe post-login routing. Middleware must not use this — token gate only there.
 */

export type PostLoginInput = {
  pathname: string;
  role: string;
  requiresActivation: boolean;
  shopStatus: string;
};

/** Dashboard URL for a Prisma `User.role` (authoritative from GET /api/auth/me). */
export function dashboardPathForRole(role: string): string {
  const r = role.trim().toUpperCase();
  if (r === "SUPER_ADMIN") return "/admin/dashboard";
  if (r === "OWNER" || r === "SHOP_ADMIN" || r === "ADMIN") return "/dashboard";
  if (r === "STAFF") {
    return "/staff/pos";
  }
  if (r === "MANAGER" || r === "CASHIER" || r === "SALES" || r === "TECHNICIAN") {
    return "/staff/dashboard";
  }
  return "/pos";
}

/** If already on the right area, return null so the caller does not navigate (no redirect loop). */
export function resolvePostLoginPath(input: PostLoginInput): string | null {
  const { pathname, role, requiresActivation, shopStatus } = input;
  const pending = requiresActivation === true || shopStatus === "PENDING";
  if (pending) {
    if (pathname === "/activate" || pathname.startsWith("/activate/")) return null;
    return "/activate";
  }

  const target = dashboardPathForRole(role);
  const r = role.trim().toUpperCase();
  if (r === "STAFF") {
    if (pathname === "/staff/pos" || pathname.startsWith("/staff/pos/")) return null;
    // Dedicated staff app: POS is the only default landing (not /staff/dashboard).
    return "/staff/pos";
  }
  if (pathname === target) return null;
  if (target === "/staff/dashboard" && pathname.startsWith("/staff")) return null;
  if (target === "/admin/dashboard" && pathname.startsWith("/admin")) return null;
  if (target === "/dashboard" && pathname.startsWith("/dashboard")) return null;

  return target;
}
