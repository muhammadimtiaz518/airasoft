import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isEntryInLockedPeriod } from "@/lib/accounting-period";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

type LedgerEntryRow = {
  id: string;
  partyType: string;
  partyId: string;
  type: string;
  referenceId: string | null;
  description: string | null;
  debit: number;
  credit: number;
  balance: number;
  createdAt: Date;
  updatedAt: Date;
};

async function recalculateBalances(
  entries: LedgerEntryRow[],
  startIndex: number,
  initialBalance: number
): Promise<{ id: string; balance: number }[]> {
  const updates: { id: string; balance: number }[] = [];
  let runningBalance = initialBalance;

  for (let i = startIndex; i < entries.length; i++) {
    runningBalance = runningBalance + entries[i].debit - entries[i].credit;
    updates.push({ id: entries[i].id, balance: runningBalance });
  }
  return updates;
}

// PUT /api/ledger/[id]
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const { id } = await params;
    const body = await request.json();
    const { description, debit, credit } = body;

    const entry = await prisma.ledgerEntry.findFirst({
      where: { id, shopId },
    });

    if (!entry) {
      return NextResponse.json({ error: "Entry not found" }, { status: 404 });
    }

    const inLockedPeriod = await isEntryInLockedPeriod(entry.createdAt, shopId);
    if (inLockedPeriod) {
      return NextResponse.json(
        { error: "This accounting period is locked." },
        { status: 403 }
      );
    }

    const debitVal = debit !== undefined ? Number(debit) || 0 : entry.debit;
    const creditVal = credit !== undefined ? Number(credit) || 0 : entry.credit;
    const descriptionVal = description !== undefined ? String(description) : entry.description;

    const allEntries = await prisma.ledgerEntry.findMany({
      where: { shopId, partyType: entry.partyType, partyId: entry.partyId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });

    const index = allEntries.findIndex((e) => e.id === id);
    if (index < 0) {
      return NextResponse.json({ error: "Entry not found" }, { status: 404 });
    }

    const prevBalance = index > 0 ? allEntries[index - 1].balance : 0;
    const newBalance = prevBalance + debitVal - creditVal;

    await prisma.$transaction(async (tx) => {
      await tx.ledgerEntry.update({
        where: { id },
        data: {
          description: descriptionVal,
          debit: debitVal,
          credit: creditVal,
          balance: newBalance,
        },
      });

      const updates = await recalculateBalances(
        allEntries as LedgerEntryRow[],
        index + 1,
        newBalance
      );

      for (const u of updates) {
        await tx.ledgerEntry.update({
          where: { id: u.id },
          data: { balance: u.balance },
        });
      }
    });

    const updated = await prisma.ledgerEntry.findFirst({
      where: { id, shopId },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("[Ledger PUT]", error);
    return NextResponse.json(
      { error: "Failed to update ledger entry" },
      { status: 500 }
    );
  }
}

