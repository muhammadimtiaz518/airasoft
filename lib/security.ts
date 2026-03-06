/**
 * Security helpers: IMEI duplicate check, invoice fraud detection, Lucky Draw protection
 */
import type { PrismaClient } from "@/app/generated/prisma/client";

type Db = Pick<PrismaClient, "blacklistedIMEI" | "inventoryItem">;

/** Check if IMEI is blacklisted (block adding to inventory). Checks global + shop-specific. */
export async function isImeiBlacklisted(
  db: Db,
  imei: string,
  shopId?: number
): Promise<boolean> {
  const trimmed = String(imei).trim();
  if (!trimmed || trimmed.length < 15) return false;
  const existing = await db.blacklistedIMEI.findFirst({
    where: {
      imei: trimmed,
      OR: shopId != null
        ? [{ shopId: null }, { shopId }]
        : [{ shopId: null }],
    },
  });
  return !!existing;
}

/** Check if IMEI already exists in inventory (duplicate within shop) */
export async function isImeiDuplicateInShop(
  db: Db,
  shopId: number,
  imei: string,
  excludeInventoryId?: number
): Promise<boolean> {
  const trimmed = String(imei).trim();
  if (!trimmed) return false;
  const existing = await db.inventoryItem.findFirst({
    where: {
      shopId,
      imei: trimmed,
      ...(excludeInventoryId != null ? { id: { not: excludeInventoryId } } : {}),
    },
  });
  return !!existing;
}

/** Validate invoice totals match (fraud detection) */
export function validateInvoiceTotals(
  linesTotal: number,
  accessoriesTotal: number,
  declaredTotal: number,
  tolerance = 0.01
): { valid: boolean; message?: string } {
  const expected = linesTotal + accessoriesTotal;
  const diff = Math.abs(declaredTotal - expected);
  if (diff > tolerance) {
    return {
      valid: false,
      message: `Invoice total mismatch: expected ${expected.toFixed(2)}, got ${declaredTotal.toFixed(2)}`,
    };
  }
  return { valid: true };
}
