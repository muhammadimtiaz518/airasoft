import type { PrismaClient } from "@/app/generated/prisma/client";
import { validateIMEI } from "./validation";

/**
 * Check if IMEI already exists in the system. Use before saving any IMEI.
 * Returns error message or null if OK to save.
 */
export async function checkImeiDuplicate(
  prisma: PrismaClient,
  imei: string,
  shopId?: number
): Promise<string | null> {
  const err = validateIMEI(imei);
  if (err) return err;

  const trimmed = String(imei).trim();
  const existing = await prisma.iMEI.findFirst({
    where: { imei: trimmed },
    select: { id: true },
  });

  if (existing) {
    return "Duplicate IMEI detected.";
  }
  return null;
}

/**
 * Check multiple IMEIs. Returns first duplicate error or null.
 */
export async function checkImeisForDuplicates(
  prisma: PrismaClient,
  imeis: string[],
  shopId?: number
): Promise<string | null> {
  const validImeis = imeis
    .map((s) => String(s).trim())
    .filter((s) => s.length === 15 && /^[0-9]+$/.test(s));

  if (validImeis.length === 0) return null;

  const existing = await prisma.iMEI.findMany({
    where: { imei: { in: validImeis } },
    select: { imei: true },
  });

  if (existing.length > 0) {
    return `Duplicate IMEI detected: ${existing.map((e) => e.imei).join(", ")}`;
  }
  return null;
}
