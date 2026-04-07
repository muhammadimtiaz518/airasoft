/**
 * Canonical snapshots for PRICE_EDIT approval: compare sale POST body to approved request meta.
 */

export type SnapshotLine = { variantId: number; imei: string; salePrice: number };
export type SnapshotAccessory = { accessoryProductId: number; quantity: number; salePrice: number };
export type SnapshotUsed = { usedPhoneId: number; salePrice: number };

export type SaleSnapshot = {
  lines: SnapshotLine[];
  accessoryLines: SnapshotAccessory[];
  usedPhoneLines: SnapshotUsed[];
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function normalizeSaleSnapshot(input: {
  lines: { variantId: number; imei?: string | null; salePrice: number }[];
  accessoryLines: { accessoryProductId: number; quantity: number; salePrice: number }[];
  usedPhoneLines: { usedPhoneId: number; salePrice: number }[];
}): SaleSnapshot {
  const lines = (input.lines ?? [])
    .map((l) => ({
      variantId: Number(l.variantId) || 0,
      imei: String(l.imei ?? "").trim(),
      salePrice: round2(Number(l.salePrice) || 0),
    }))
    .filter((l) => l.variantId > 0 && l.salePrice > 0)
    .sort((a, b) => a.variantId - b.variantId || a.imei.localeCompare(b.imei));

  const accessoryLines = (input.accessoryLines ?? [])
    .map((a) => ({
      accessoryProductId: Number(a.accessoryProductId) || 0,
      quantity: Math.max(1, parseInt(String(a.quantity), 10) || 1),
      salePrice: round2(Number(a.salePrice) || 0),
    }))
    .filter((a) => a.accessoryProductId > 0 && a.salePrice > 0)
    .sort((a, b) => a.accessoryProductId - b.accessoryProductId);

  const usedPhoneLines = (input.usedPhoneLines ?? [])
    .map((u) => ({
      usedPhoneId: Number(u.usedPhoneId) || 0,
      salePrice: round2(Number(u.salePrice) || 0),
    }))
    .filter((u) => u.usedPhoneId > 0 && u.salePrice > 0)
    .sort((a, b) => a.usedPhoneId - b.usedPhoneId);

  return { lines, accessoryLines, usedPhoneLines };
}

export function snapshotsEqual(a: SaleSnapshot | null, b: SaleSnapshot | null): boolean {
  if (!a || !b) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

export function proposedSubtotalFromSnapshot(s: SaleSnapshot): number {
  let t = 0;
  for (const l of s.lines) t += l.salePrice;
  for (const a of s.accessoryLines) t += a.quantity * a.salePrice;
  for (const u of s.usedPhoneLines) t += u.salePrice;
  return round2(t);
}

/** Read snapshot stored on an APPROVED PRICE_EDIT approval row. */
export function saleSnapshotFromApprovalMeta(meta: unknown): SaleSnapshot | null {
  if (!meta || typeof meta !== "object") return null;
  const m = meta as { snapshot?: unknown };
  if (!m.snapshot || typeof m.snapshot !== "object") return null;
  const s = m.snapshot as {
    lines?: SnapshotLine[];
    accessoryLines?: SnapshotAccessory[];
    usedPhoneLines?: SnapshotUsed[];
  };
  return normalizeSaleSnapshot({
    lines: (s.lines ?? []) as { variantId: number; imei?: string | null; salePrice: number }[],
    accessoryLines: (s.accessoryLines ?? []) as {
      accessoryProductId: number;
      quantity: number;
      salePrice: number;
    }[],
    usedPhoneLines: (s.usedPhoneLines ?? []) as { usedPhoneId: number; salePrice: number }[],
  });
}
