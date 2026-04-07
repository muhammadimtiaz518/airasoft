/**
 * In-memory LAN staff-access cache + subscribers for instant UI (no refetch on open).
 */

export type LanStatus = {
  lanStaffAccess: boolean;
  lanWifiName: string | null;
  localIp: string;
  port: number;
  connectionUrl: string;
  qrDataUrl: string | null;
  connectedDevices: number;
  activeStaff: { username: string; name: string | null; role: string; ip: string; lastSeen: number }[];
};

export type LanCacheSnapshot = {
  data: LanStatus | null;
  permissionDenied: boolean;
  error: string | null;
  fetchedAt: number;
};

const TTL_MS = 90_000;

let cache: LanCacheSnapshot | null = null;
let inFlightPromise: Promise<void> | null = null;
let activeRequests = 0;
let cacheVersion = 0;
const listeners = new Set<() => void>();

function notifyLanCache() {
  cacheVersion += 1;
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      /* ignore */
    }
  });
}

export function subscribeLanCache(onStoreChange: () => void) {
  listeners.add(onStoreChange);
  return () => listeners.delete(onStoreChange);
}

export function getLanCacheVersion(): number {
  return cacheVersion;
}

export function getLanCacheSnapshot(): LanCacheSnapshot | null {
  return cache;
}

export function isLanCacheFresh(): boolean {
  if (!cache) return false;
  return Date.now() - cache.fetchedAt < TTL_MS;
}

export function isLanRequestInFlight(): boolean {
  return activeRequests > 0;
}

export function invalidateLanStaffAccessCache(): void {
  cache = null;
  notifyLanCache();
}

async function doFetch(): Promise<void> {
  activeRequests += 1;
  notifyLanCache();
  try {
    const res = await fetch("/api/lan/status", { credentials: "include" });
    if (res.status === 403) {
      cache = { data: null, permissionDenied: true, error: null, fetchedAt: Date.now() };
      return;
    }
    if (!res.ok) {
      cache = {
        data: null,
        permissionDenied: false,
        error: "Failed to load LAN status",
        fetchedAt: Date.now(),
      };
      return;
    }
    const data = (await res.json()) as LanStatus;
    cache = { data, permissionDenied: false, error: null, fetchedAt: Date.now() };
  } catch (e) {
    cache = {
      data: null,
      permissionDenied: false,
      error: e instanceof Error ? e.message : "Failed to load",
      fetchedAt: Date.now(),
    };
  } finally {
    activeRequests -= 1;
    notifyLanCache();
  }
}

/**
 * Fetches LAN status unless cache is fresh (unless force).
 */
export function prefetchLanStaffAccess(force = false): Promise<void> {
  if (!force && cache && Date.now() - cache.fetchedAt < TTL_MS) {
    return Promise.resolve();
  }
  if (inFlightPromise && !force) {
    return inFlightPromise;
  }
  const run = async () => {
    await doFetch();
    inFlightPromise = null;
  };
  inFlightPromise = run();
  return inFlightPromise;
}
