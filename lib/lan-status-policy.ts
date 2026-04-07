/**
 * Who may call GET /api/lan/status and POST /api/lan/toggle (LAN QR / Wi‑Fi staff access).
 * Client-safe — no Node imports.
 */
export const LAN_STATUS_API_ROLES = ["OWNER", "SHOP_ADMIN", "MANAGER"] as const;

export function canCallLanStatusApi(role: string | null | undefined): boolean {
  return role != null && (LAN_STATUS_API_ROLES as readonly string[]).includes(role);
}
