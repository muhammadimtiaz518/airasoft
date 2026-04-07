/**
 * POS Offline Storage - IndexedDB for offline sales
 * Stores pending transactions and syncs when online
 */

const DB_NAME = "airasoft-pos-offline";
const DB_VERSION = 1;
const STORE_PENDING = "pending_sales";
const STORE_IMEI_CACHE = "imei_cache";
const STORE_POS_GRID = "pos_grid_cache";
const CART_KEY = "airasoft_pos_mobile_cart_v1";

export type PendingSalePayload = {
  id: string;
  createdAt: number;
  status: "PENDING_SYNC";
  payload: {
    customerId?: number;
    customerName?: string;
    customerPhone?: string;
    customerType?: string;
    invoiceNo: string;
    date: string;
    paidAmount: number;
    paymentMethod: string;
    paymentSplit?: { cash: number; bank: number; card: number };
    lines: Array<{ variantId: number; imei: string; salePrice: number }>;
    accessoryLines?: Array<{ accessoryProductId: number; quantity: number; salePrice: number }>;
    exchange?: { model: string; imei?: string; condition: string; value: number };
  };
};

export type ImeiCacheEntry = {
  imei: string;
  productName: string;
  variant: string;
  price: number;
  dealerPrice?: number;
  costPrice: number;
  status: string;
  variantId: number;
  inventoryId: number;
  cachedAt: number;
};

export type CachedPosGrid = {
  smartphones: Array<{
    inventoryId: number;
    variantId: number;
    productName: string;
    brandName: string;
    price: number;
    costPrice?: number;
    imei: string | null;
  }>;
  accessories: Array<{
    id: number;
    name: string;
    salePrice: number;
    purchasePrice: number;
    stockQuantity: number;
  }>;
  cachedAt: number;
};

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_PENDING)) {
        db.createObjectStore(STORE_PENDING, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_IMEI_CACHE)) {
        const store = db.createObjectStore(STORE_IMEI_CACHE, { keyPath: "imei" });
        store.createIndex("cachedAt", "cachedAt", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_POS_GRID)) {
        db.createObjectStore(STORE_POS_GRID, { keyPath: "id" });
      }
    };
  });
}

export async function savePendingSale(payload: PendingSalePayload["payload"]): Promise<string> {
  const db = await openDB();
  const id = `offline_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  const record: PendingSalePayload = {
    id,
    createdAt: Date.now(),
    status: "PENDING_SYNC",
    payload,
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PENDING, "readwrite");
    tx.onerror = () => reject(tx.error);
    tx.oncomplete = () => resolve(id);
    tx.objectStore(STORE_PENDING).put(record);
    db.close();
  });
}

export async function getPendingSales(): Promise<PendingSalePayload[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PENDING, "readonly");
    const req = tx.objectStore(STORE_PENDING).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

export async function removePendingSale(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PENDING, "readwrite");
    tx.onerror = () => reject(tx.error);
    tx.oncomplete = () => resolve();
    tx.objectStore(STORE_PENDING).delete(id);
    db.close();
  });
}

export async function cacheImeiLookup(imei: string, data: Omit<ImeiCacheEntry, "imei" | "cachedAt">): Promise<void> {
  const db = await openDB();
  const entry: ImeiCacheEntry = {
    imei,
    ...data,
    cachedAt: Date.now(),
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_IMEI_CACHE, "readwrite");
    tx.onerror = () => reject(tx.error);
    tx.oncomplete = () => resolve();
    tx.objectStore(STORE_IMEI_CACHE).put(entry);
    db.close();
  });
}

export async function getCachedImei(imei: string): Promise<ImeiCacheEntry | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_IMEI_CACHE, "readonly");
    const req = tx.objectStore(STORE_IMEI_CACHE).get(imei);
    req.onsuccess = () => {
      const entry = req.result as ImeiCacheEntry | undefined;
      if (entry && Date.now() - entry.cachedAt < 24 * 60 * 60 * 1000) {
        resolve(entry);
      } else {
        resolve(null);
      }
    };
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

export function isOnline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine;
}

export async function preloadImeiCache(): Promise<number> {
  if (typeof fetch === "undefined") return 0;
  const res = await fetch("/api/inventory/imei-cache?limit=200", { credentials: "include" });
  if (!res.ok) return 0;
  const data = await res.json();
  const items = data.items ?? [];
  if (!Array.isArray(items)) return 0;
  let count = 0;
  for (const it of items) {
    if (it.imei && it.status === "IN_STOCK") {
      const price = it.price ?? it.walkInPrice ?? 0;
      const dealerPrice = it.dealerPrice ?? price;
      await cacheImeiLookup(it.imei, {
        productName: it.productName ?? "",
        variant: it.variant ?? "",
        price,
        dealerPrice,
        costPrice: it.costPrice ?? 0,
        status: "IN_STOCK",
        variantId: it.variantId ?? 0,
        inventoryId: it.inventoryId ?? 0,
      });
      count++;
    }
  }
  return count;
}

export async function saveCachedPosGrid(data: Omit<CachedPosGrid, "cachedAt">): Promise<void> {
  const db = await openDB();
  const entry: CachedPosGrid & { id: string } = {
    id: "main",
    ...data,
    cachedAt: Date.now(),
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_POS_GRID, "readwrite");
    tx.onerror = () => reject(tx.error);
    tx.oncomplete = () => resolve();
    tx.objectStore(STORE_POS_GRID).put(entry);
    db.close();
  });
}

export async function getCachedPosGrid(maxAgeMs = 12 * 60 * 60 * 1000): Promise<CachedPosGrid | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_POS_GRID, "readonly");
    const req = tx.objectStore(STORE_POS_GRID).get("main");
    req.onsuccess = () => {
      const entry = req.result as (CachedPosGrid & { id: string }) | undefined;
      if (!entry) {
        resolve(null);
        return;
      }
      if (Date.now() - entry.cachedAt > maxAgeMs) {
        resolve(null);
        return;
      }
      resolve({
        smartphones: entry.smartphones ?? [],
        accessories: entry.accessories ?? [],
        cachedAt: entry.cachedAt,
      });
    };
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

export function saveMobilePosCart(cart: unknown): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch {
    // ignore quota errors
  }
}

export function getMobilePosCart<T>(): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function clearMobilePosCart(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(CART_KEY);
}

export async function syncPendingSales(): Promise<{ synced: number; failed: number }> {
  if (!isOnline()) return { synced: 0, failed: 0 };
  const pending = await getPendingSales();
  let synced = 0;
  let failed = 0;
  for (const item of pending) {
    try {
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(item.payload),
      });
      if (!res.ok) {
        failed++;
        continue;
      }
      await removePendingSale(item.id);
      synced++;
    } catch {
      failed++;
    }
  }
  return { synced, failed };
}
