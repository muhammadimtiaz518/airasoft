/**
 * Lightweight offline queue (localStorage). Replay on `online`.
 * Use for staff actions when you wrap fetches; does not intercept global fetch.
 */

const QUEUE_KEY = "airasoft_offline_sync_queue_v1";

export type QueuedRequest = {
  id: string;
  url: string;
  method: string;
  body: string | null;
  headers: Record<string, string>;
  createdAt: number;
};

function readQueue(): QueuedRequest[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as QueuedRequest[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(items: QueuedRequest[]) {
  localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
}

export function enqueueOfflineRequest(entry: Omit<QueuedRequest, "id" | "createdAt">): void {
  const q = readQueue();
  q.push({
    ...entry,
    id: crypto.randomUUID?.() ?? `q-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    createdAt: Date.now(),
  });
  writeQueue(q);
}

export function getOfflineQueueLength(): number {
  return readQueue().length;
}

/** Replay queued POST/PUT/PATCH with credentials. Failed items stay in queue. */
export async function flushOfflineSyncQueue(): Promise<{ sent: number; failed: number }> {
  if (typeof window === "undefined" || !navigator.onLine) {
    return { sent: 0, failed: 0 };
  }
  const q = readQueue();
  if (q.length === 0) return { sent: 0, failed: 0 };

  const remaining: QueuedRequest[] = [];
  let sent = 0;
  for (const item of q) {
    try {
      const res = await fetch(item.url, {
        method: item.method,
        credentials: "include",
        headers: { "Content-Type": "application/json", ...item.headers },
        body: item.body && item.method !== "GET" ? item.body : undefined,
      });
      if (res.ok) sent++;
      else remaining.push(item);
    } catch {
      remaining.push(item);
    }
  }
  writeQueue(remaining);
  return { sent, failed: remaining.length };
}

const STAFF_CACHE_PREFIX = "airasoft_staff_cache:";

/** Cache JSON in memory + sessionStorage for faster repeat views (tab-scoped). */
export function staffCacheSet(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(STAFF_CACHE_PREFIX + key, JSON.stringify({ t: Date.now(), v: value }));
  } catch {
    /* quota */
  }
}

export function staffCacheGet<T>(key: string, maxAgeMs: number): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(STAFF_CACHE_PREFIX + key);
    if (!raw) return null;
    const { t, v } = JSON.parse(raw) as { t: number; v: T };
    if (Date.now() - t > maxAgeMs) return null;
    return v;
  } catch {
    return null;
  }
}
