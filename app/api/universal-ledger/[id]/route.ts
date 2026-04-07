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

export async function PATCH(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(_req);
    const { id } = await params;
    const body = await _req.json();

    const debitVal = Number(body.debit) || 0;
    const creditVal = Number(body.credit) || 0;
    const descriptionVal = body.description?.trim() || null;

    if (debitVal <= 0 && creditVal <= 0) {
      return NextResponse.json(
        { error: "Either debit or credit must be greater than 0" },
        { status: 400 }
      );
    }

    if (debitVal > 0 && creditVal > 0) {
      return NextResponse.json(
        { error: "Enter either debit or credit, not both" },
        { status: 400 }
      );
    }

    const entry = await prisma.ledgerEntry.findFirst({ where: { id, shopId } });
    if (!entry) {
      return NextResponse.json({ error: "Entry not found" }, { status: 404 });
    }

    const oldData = { ...entry };

    const inLockedPeriod = await isEntryInLockedPeriod(entry.createdAt, shopId);
    if (inLockedPeriod) {
      return NextResponse.json(
        { error: "This accounting period is locked." },
        { status: 403 }
      );
    }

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
          debit: debitVal,
          credit: creditVal,
          description: descriptionVal,
          balance: newBalance,
        },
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
    });

    const updated = await prisma.ledgerEntry.findFirst({ where: { id, shopId } });
    if (updated) {
      await prisma.auditLog.create({
        data: {
          action: "EDIT",
          tableName: "LedgerEntry",
          recordId: id,
          oldData: oldData as unknown as object,
          newData: updated as unknown as object,
        },
      });
    }
    return NextResponse.json(updated);
  } catch (error) {
    console.error("LEDGER UPDATE ERROR:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

