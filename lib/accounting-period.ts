import { prisma } from "@/lib/prisma";

/**
 * Check if a ledger entry's createdAt falls within a locked accounting period.
 * Returns true if the entry is in a locked period (edit/reverse should be blocked).
 */
export async function isEntryInLockedPeriod(createdAt: Date, shopId?: number): Promise<boolean> {
  const where: { isLocked: boolean; startDate: { lte: Date }; endDate: { gte: Date }; shopId?: number } = {
    isLocked: true,
    startDate: { lte: createdAt },
    endDate: { gte: createdAt },
  };
  if (shopId != null) where.shopId = shopId;
  const lockedPeriod = await prisma.accountingPeriod.findFirst({ where });
  return !!lockedPeriod;
}
