/*
 * Airasoft Khata System
 * Status: LOCKED MODULE
 * Version: v1.0
 *
 * This module is finalized and should not be modified unless fixing bugs.
 * Do not change database schema or core logic without version upgrade.
 */
import { prisma } from "@/lib/prisma";

/**
 * Balance rule: balance = sum(positive entries) - sum(received entries).
 * Positive = customer owes (Baqaya, Mobile Diya, Cash Diya).
 * Negative = received (Payment Mila, Mobile Wasool).
 */
export const KHATA_TYPES = [
  "credit",
  "debit",
  "amanat",
  "withdraw",
  "note",
  "pos_sale",
  "baqaya",
  "mobile_diya",
  "cash_diya",
  "payment_mila",
  "mobile_wasool",
] as const;

/** +1 = customer owes, -1 = received (reduces balance), 0 = note */
export const BALANCE_DELTA: Record<string, number> = {
  credit: 1,
  debit: -1,
  amanat: -1,
  withdraw: 1,
  note: 0,
  pos_sale: 1,
  baqaya: 1,
  mobile_diya: 1,
  cash_diya: 1,
  payment_mila: -1,
  mobile_wasool: -1,
};

/** Effective date for ordering: entry date if set, else createdAt */
function effectiveDate(tx: { date: Date | null; createdAt: Date }): Date {
  return tx.date ?? tx.createdAt;
}

/**
 * Recompute running balance for all transactions of a customer (chronological order by entry date).
 * and update customer.balance. Ensures each row shows correct running balance.
 */
export async function recalcCustomerBalance(customerId: number): Promise<void> {
  const txs = await prisma.khataTransaction.findMany({
    where: { customerId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  txs.sort((a, b) => {
    const da = effectiveDate(a);
    const db = effectiveDate(b);
    const t = da.getTime() - db.getTime();
    if (t !== 0) return t;
    return a.id - b.id;
  });
  let running = 0;
  for (const tx of txs) {
    const delta = BALANCE_DELTA[tx.type] ?? 0;
    running += delta * (tx.type === "note" ? 0 : tx.amount);
    await prisma.khataTransaction.update({
      where: { id: tx.id },
      data: { balance: running },
    });
  }
  await prisma.khataCustomer.update({
    where: { id: customerId },
    data: { balance: running },
  });
}
