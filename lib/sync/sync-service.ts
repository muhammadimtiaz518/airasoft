/**
 * Client-side sync: push local queue to cloud, pull cloud changes and apply locally.
 * Use from the frontend when APP_MODE=local and NEXT_PUBLIC_CLOUD_API_URL is set.
 * Detects online via navigator.onLine; call runSync(shopId) when online.
 */

const CLOUD_API_URL = process.env.NEXT_PUBLIC_CLOUD_API_URL ?? "";

export type SyncResult = {
  ok: boolean;
  pushed: number;
  pulled: { sales: number; customers: number; inventoryItems: number };
  applied: { sales: number; customers: number; inventoryItems: number };
  error?: string;
};

async function getAuthHeaders(): Promise<HeadersInit> {
  const headers: HeadersInit = { "Content-Type": "application/json" };
  return headers;
}

export async function isCloudReachable(): Promise<boolean> {
  if (!CLOUD_API_URL || (typeof navigator !== "undefined" && !navigator.onLine)) return false;
  try {
    const r = await fetch(`${CLOUD_API_URL}/api/sync/status`, { method: "GET", cache: "no-store" });
    return r.ok;
  } catch {
    return false;
  }
}

/**
 * Run full sync: get pending queue from local API, push to cloud, ack queue, pull from cloud, apply locally.
 */
export async function runSync(shopId: number): Promise<SyncResult> {
  const result: SyncResult = {
    ok: false,
    pushed: 0,
    pulled: { sales: 0, customers: 0, inventoryItems: 0 },
    applied: { sales: 0, customers: 0, inventoryItems: 0 },
  };
  if (!CLOUD_API_URL) {
    result.error = "NEXT_PUBLIC_CLOUD_API_URL not set";
    return result;
  }
  const headers = await getAuthHeaders();

  try {
    const pendingRes = await fetch("/api/sync/queue", { credentials: "include" });
    const pending: Array<{ id: number; entityType: string; entityId: string; action: string; payload: unknown }> = pendingRes.ok ? await pendingRes.json() : [];
    const ids = pending.map((p) => p.id);

    if (pending.length > 0) {
      const pushRes = await fetch(`${CLOUD_API_URL}/api/sync/push`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          shopId,
          items: pending.map((p) => ({
            entityType: p.entityType,
            entityId: p.entityId,
            action: p.action,
            payload: p.payload,
          })),
        }),
      });
      if (!pushRes.ok) {
        result.error = `Push failed: ${pushRes.status}`;
        return result;
      }
      const pushData = await pushRes.json();
      result.pushed = pushData.results?.filter((r: { ok: boolean }) => r.ok).length ?? 0;
      if (ids.length > 0) {
        await fetch("/api/sync/queue", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ ids }),
        });
      }
    }

    const lastPull = typeof localStorage !== "undefined" ? localStorage.getItem(`sync_pull_${shopId}`) : null;
    const since = lastPull ?? new Date(0).toISOString();
    const pullRes = await fetch(
      `${CLOUD_API_URL}/api/sync/pull?shopId=${shopId}&since=${encodeURIComponent(since)}`,
      { headers }
    );
    if (!pullRes.ok) {
      result.error = result.error ?? `Pull failed: ${pullRes.status}`;
      return result;
    }
    const pullData = await pullRes.json();
    result.pulled = {
      sales: pullData.sales?.length ?? 0,
      customers: pullData.customers?.length ?? 0,
      inventoryItems: pullData.inventoryItems?.length ?? 0,
    };

    if (result.pulled.sales > 0 || result.pulled.customers > 0 || result.pulled.inventoryItems > 0) {
      const applyRes = await fetch("/api/sync/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          sales: pullData.sales ?? [],
          customers: pullData.customers ?? [],
          inventoryItems: pullData.inventoryItems ?? [],
        }),
      });
      if (applyRes.ok) {
        const applyData = await applyRes.json();
        result.applied = applyData.applied ?? result.applied;
      }
    }

    if (typeof localStorage !== "undefined") {
      localStorage.setItem(`sync_pull_${shopId}`, pullData.pulledAt ?? new Date().toISOString());
    }
    result.ok = true;
    return result;
  } catch (e) {
    result.error = e instanceof Error ? e.message : "Sync failed";
    return result;
  }
}
