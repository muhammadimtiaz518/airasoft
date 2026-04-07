/**
 * Client-only: queue staff POS sales when offline; replay with POST /api/sales when online.
 */

const STORAGE_KEY = "airasoft_offline_pos_sales_v1";

export type OfflinePosSaleRecord = {
  localId: string;
  createdAt: number;
  status: "pending" | "synced" | "failed";
  /** Fields for POST /api/sales (invoiceNo added at sync time). */
  payload: Record<string, unknown>;
  lastError?: string;
};

function readAll(): OfflinePosSaleRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const p = JSON.parse(raw) as unknown;
    return Array.isArray(p) ? (p as OfflinePosSaleRecord[]) : [];
  } catch {
    return [];
  }
}

function writeAll(rows: OfflinePosSaleRecord[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
  } catch {
    /* quota */
  }
}

export function listOfflinePosSales(): OfflinePosSaleRecord[] {
  return readAll();
}

export function countPendingOfflinePosSales(): number {
  return readAll().filter((r) => r.status === "pending").length;
}

export function enqueueOfflinePosSale(payload: Record<string, unknown>): string {
  const localId = crypto.randomUUID?.() ?? `off-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const row: OfflinePosSaleRecord = {
    localId,
    createdAt: Date.now(),
    status: "pending",
    payload: { ...payload },
  };
  const q = readAll();
  q.push(row);
  writeAll(q);
  return localId;
}

export function removeOfflinePosSale(localId: string) {
  writeAll(readAll().filter((r) => r.localId !== localId));
}

export function markOfflinePosSaleFailed(localId: string, err: string) {
  const q = readAll();
  const i = q.findIndex((r) => r.localId === localId);
  if (i >= 0) {
    q[i] = { ...q[i], status: "failed", lastError: err.slice(0, 500) };
    writeAll(q);
  }
}

export function resetPendingForRetry(localId: string) {
  const q = readAll();
  const i = q.findIndex((r) => r.localId === localId);
  if (i >= 0 && q[i].status === "failed") {
    q[i] = { ...q[i], status: "pending", lastError: undefined };
    writeAll(q);
  }
}

/**
 * Push pending offline sales to the server. Each sale: GET next invoice → POST /api/sales with offlineLocalId.
 */
export async function flushOfflinePosSalesQueue(): Promise<{ synced: number; failed: number }> {
  if (typeof window === "undefined" || !navigator.onLine) {
    return { synced: 0, failed: 0 };
  }

  let synced = 0;
  let failed = 0;
  const pending = readAll().filter((r) => r.status === "pending");

  for (const row of pending) {
    try {
      const invRes = await fetch("/api/sales/next-invoice-no", { credentials: "include", cache: "no-store" });
      const invJson = (await invRes.json().catch(() => ({}))) as { invoiceNo?: string };
      if (!invRes.ok || !invJson.invoiceNo) {
        markOfflinePosSaleFailed(row.localId, "Could not allocate invoice number");
        failed++;
        continue;
      }
      const body = {
        ...row.payload,
        invoiceNo: invJson.invoiceNo,
        offlineLocalId: row.localId,
      };
      const saleRes = await fetch("/api/sales", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!saleRes.ok) {
        const j = (await saleRes.json().catch(() => ({}))) as { error?: string };
        markOfflinePosSaleFailed(row.localId, typeof j.error === "string" ? j.error : `HTTP ${saleRes.status}`);
        failed++;
        continue;
      }
      removeOfflinePosSale(row.localId);
      synced++;
    } catch (e) {
      markOfflinePosSaleFailed(
        row.localId,
        e instanceof Error ? e.message : "Network error"
      );
      failed++;
    }
  }

  return { synced, failed };
}
