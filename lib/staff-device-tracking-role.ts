/**
 * Roles that send device pings and appear in GET /api/staff/active-devices.
 * Shop admins / owners are excluded.
 */
const EXCLUDED = new Set(["OWNER", "SHOP_ADMIN", "SUPER_ADMIN"]);

export function shouldTrackStaffDevicePresence(role: string | null | undefined): boolean {
  if (!role) return false;
  return !EXCLUDED.has(role.trim().toUpperCase());
}
