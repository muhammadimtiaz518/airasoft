/**
 * Universal Ledger Engine
 * Creates ledger entries for CUSTOMER, DEALER, SUPPLIER
 * Balance = previousBalance + debit - credit
 */

import type { PrismaClient } from "@/app/generated/prisma/client";

type Tx = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;

export type EntityType = "CUSTOMER" | "DEALER" | "SUPPLIER";
export type ReferenceType = "SALE" | "PURCHASE" | "PAYMENT" | "RETURN" | "EXCHANGE" | "ADJUSTMENT";

export async function createLedgerEntry(
  tx: Tx,
  params: {
    shopId: number;
    entityType: EntityType;
    entityId: string;
    date?: Date;
    description: string;
    debit: number;
    credit: number;
    referenceType?: ReferenceType;
    referenceId?: string | null;
  }
): Promise<{ balance: number }> {
  const { shopId, entityType, entityId, description, debit, credit } = params;
  const date = params.date ?? new Date();
  const referenceType = params.referenceType ?? null;
  const referenceId = params.referenceId ?? null;

  const last = await tx.ledger.findFirst({
    where: { shopId, entityType, entityId },
    orderBy: [{ date: "desc" }, { id: "desc" }],
    select: { balance: true },
  });

  const previousBalance = last?.balance ?? 0;
  const balance = previousBalance + debit - credit;

  await tx.ledger.create({
    data: {
      shopId,
      entityType,
      entityId,
      date,
      description,
      debit,
      credit,
      balance,
      referenceType,
      referenceId,
    },
  });

  return { balance };
}
