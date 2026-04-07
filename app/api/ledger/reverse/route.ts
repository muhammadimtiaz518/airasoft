import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isEntryInLockedPeriod } from "@/lib/accounting-period";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

type LedgerRow = {
  id: string;
  debit: number;
  credit: number;
};

function recalculateBalances(
  entries: LedgerRow[],
  startIndex: number,
  initialBalance: number
): { id: string; balance: number }[] {
  const updates: { id: string; balance: number }[] = [];
  let running = initialBalance;
  for (let i = startIndex; i < entries.length; i++) {
    running = running + entries[i].debit - entries[i].credit;
    updates.push({ id: entries[i].id, balance: running });
  }
  return updates;
}

export async function POST(req: NextRequest) {
  try {
    const shopId = await requireShopId(req);
    const body = await req.json();
    const entryId = body.entryId != null ? String(body.entryId) : "";

    if (!entryId) {
      return NextResponse.json(
        { error: "Entry ID required" },
        { status: 400 }
      );
    }

    const original = await prisma.ledgerEntry.findFirst({
      where: { id: entryId, shopId },
    });

    if (!original) {
      return NextResponse.json(
        { error: "Entry not found" },
        { status: 404 }
      );
    }

    const inLockedPeriod = await isEntryInLockedPeriod(original.createdAt);
    if (inLockedPeriod) {
      return NextResponse.json(
        { error: "This accounting period is locked." },
        { status: 403 }
      );
    }

    // Check if already reversed
    const existingReversal = await prisma.ledgerEntry.findFirst({
      where: { shopId, reversalOfId: entryId },
    });
    if (existingReversal) {
      return NextResponse.json(
        { error: "Entry has already been reversed" },
        { status: 400 }
      );
    }

    const reversalEntry = await prisma.$transaction(async (tx) => {
      const newEntry = await tx.ledgerEntry.create({
        data: {
          shopId,
          partyType: original.partyType,
          partyId: original.partyId,
          type: "ADJUSTMENT",
          debit: original.credit,
          credit: original.debit,
          description: `Reversal of Entry ID ${entryId}`,
          reversalOfId: entryId,
          balance: 0, // will be recalculated
        },
      });

      const allEntries = await tx.ledgerEntry.findMany({
        where: {
          shopId,
          partyType: original.partyType,
          partyId: original.partyId,
        },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      });

      const index = allEntries.findIndex((e) => e.id === newEntry.id);
      const prevBalance = index > 0 ? allEntries[index - 1].balance : 0;
      const newBalance = prevBalance + newEntry.debit - newEntry.credit;

      await tx.ledgerEntry.update({
        where: { id: newEntry.id },
        data: { balance: newBalance },
      });

      const updates = recalculateBalances(
        allEntries as LedgerRow[],
        index + 1,
        newBalance
      );
      for (const u of updates) {
        await tx.ledgerEntry.update({
          where: { id: u.id },
          data: { balance: u.balance },
        });
      }

      return newEntry;
    });

    await prisma.auditLog.create({
      data: {
        action: "REVERSE",
        tableName: "LedgerEntry",
        recordId: reversalEntry.id,
        oldData: original as unknown as object,
        newData: reversalEntry as unknown as object,
      },
    });

    return NextResponse.json(reversalEntry);
  } catch (error) {
    console.error("LEDGER REVERSE ERROR:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
