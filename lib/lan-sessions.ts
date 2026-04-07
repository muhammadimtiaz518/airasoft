/**
 * In-memory LAN staff sessions (desktop / single Node process).
 * Cleared when staff access is disabled from the dashboard.
 */

export type LanSessionEntry = {
  userId: number;
  username: string;
  name: string | null;
  role: string;
  ip: string;
  lastSeen: number;
};

const sessions = new Map<string, LanSessionEntry>();

function key(userId: number, ip: string) {
  return `${userId}@${ip}`;
}

export function registerLanSession(entry: Omit<LanSessionEntry, "lastSeen">): void {
  const k = key(entry.userId, entry.ip);
  sessions.set(k, { ...entry, lastSeen: Date.now() });
}

export function touchLanSession(userId: number, ip: string): void {
  const k = key(userId, ip);
  const s = sessions.get(k);
  if (s) sessions.set(k, { ...s, lastSeen: Date.now() });
}

export function clearAllLanSessions(): void {
  sessions.clear();
}

export function getLanSessionsList(): LanSessionEntry[] {
  const now = Date.now();
  const stale = 30 * 60 * 1000;
  const out: LanSessionEntry[] = [];
  for (const [k, v] of sessions) {
    if (now - v.lastSeen > stale) {
      sessions.delete(k);
      continue;
    }
    out.push(v);
  }
  out.sort((a, b) => b.lastSeen - a.lastSeen);
  return out;
}

export function getLanConnectedCount(): number {
  return getLanSessionsList().length;
}
