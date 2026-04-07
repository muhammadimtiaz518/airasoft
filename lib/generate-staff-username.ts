import { prisma } from "@/lib/prisma";

const MAX_BASE_LEN = 32;

/**
 * Step 1: clean name — lowercase, remove spaces (per spec), keep only a-z0-9.
 */
export function cleanStaffUsernameBase(name: string): string {
  const raw = name.toLowerCase().replace(/\s+/g, "");
  const base = raw.replace(/[^a-z0-9]/g, "");
  const trimmed = base.slice(0, MAX_BASE_LEN);
  return trimmed || "staff";
}

/**
 * Per-shop unique username: `{base}{NN}` e.g. ahmadali01, ahmadali02.
 * Loops until a free username is found for this shop.
 */
export async function generateUniqueStaffUsername(shopId: number, name: string): Promise<string> {
  const base = cleanStaffUsernameBase(name);
  let i = 1;
  while (i < 100_000) {
    const suffix = String(i).padStart(2, "0");
    const candidate = `${base}${suffix}`;
    const exists = await prisma.user.findFirst({
      where: { shopId, username: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
    i += 1;
  }
  throw new Error("Unable to generate unique username");
}
