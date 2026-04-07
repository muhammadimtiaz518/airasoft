/**
 * Client-only: cached staff POS catalog for offline selling.
 */

const KEY = "airasoft_offline_pos_catalog_v1";

export type PosCatalogCache = {
  savedAt: number;
  products: unknown[];
};

export function savePosProductCatalog(products: unknown[]) {
  if (typeof window === "undefined") return;
  try {
    const payload: PosCatalogCache = { savedAt: Date.now(), products };
    localStorage.setItem(KEY, JSON.stringify(payload));
  } catch {
    /* quota */
  }
}

export function loadPosProductCatalog(): PosCatalogCache | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as PosCatalogCache;
    if (!p || !Array.isArray(p.products)) return null;
    return p;
  } catch {
    return null;
  }
}

export function filterCachedProducts<T extends { displayName?: string; name?: string; sku?: string }>(
  products: T[],
  q: string
): T[] {
  const s = q.trim().toLowerCase();
  if (!s) return products;
  return products.filter((p) => {
    const dn = (p.displayName ?? p.name ?? "").toLowerCase();
    const sku = (p.sku ?? "").toLowerCase();
    return dn.includes(s) || sku.includes(s);
  });
}
