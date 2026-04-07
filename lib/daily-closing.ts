import { prisma } from "@/lib/prisma";

/**
 * Returns true if the given shop has a daily closing report for the given date (so that day is locked).
 */
export async function isDayClosed(shopId: number, date: Date): Promise<boolean> {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const report = await prisma.dailyClosingReport.findUnique({
    where: { shopId_closingDate: { shopId, closingDate: d } },
  });
  return !!report;
}

/**
 * Roles that can edit/delete invoices for a closed day (admin override).
 */
export function canUnlockClosedDay(role: string | null | undefined): boolean {
  return role === "OWNER" || role === "SHOP_ADMIN";
}
