import os from "os";

/** Roles allowed to sign in from mobile / LAN (not owner-only desktop). */
export const LAN_STAFF_ROLES = ["MANAGER", "CASHIER", "SALES", "TECHNICIAN"] as const;

export type LanStaffRole = (typeof LAN_STAFF_ROLES)[number];

export function isLanStaffRole(role: string): boolean {
  return (LAN_STAFF_ROLES as readonly string[]).includes(role);
}

/**
 * Prefer IPv4 LAN address (192.168.x, 10.x, 172.16–31.x).
 */
export function getLocalNetworkIPv4(): string | null {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    const addrs = nets[name];
    if (!addrs) continue;
    for (const a of addrs) {
      if (a.family !== "IPv4" || a.internal) continue;
      const ip = a.address;
      if (isPrivateLanIp(ip)) return ip;
    }
  }
  return null;
}

export function isPrivateLanIp(ip: string): boolean {
  if (!ip || ip === "127.0.0.1" || ip === "::1") return false;
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return false;
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

export function isLocalhostIp(ip: string): boolean {
  const t = ip.trim().toLowerCase();
  return t === "127.0.0.1" || t === "::1" || t === "::ffff:127.0.0.1" || t.startsWith("127.");
}

export function getClientIpFromHeaders(headers: Headers): string {
  const fwd = headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  const real = headers.get("x-real-ip");
  if (real) return real.trim();
  return "127.0.0.1";
}

export function getClientIpFromRequestLike(request: { headers: Headers }): string {
  return getClientIpFromHeaders(request.headers);
}
