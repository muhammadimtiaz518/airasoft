import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

type LineInput = { accountId: number; debit: number; credit: number };

// POST /api/journal - create journal entry (double-entry)
export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const body = await request.json();
    const reference = (body.reference as string)?.trim() || null;
    const dateStr = body.date as string | undefined;
    const memo = (body.memo as string)?.trim() || null;
    const lines = (body.lines as LineInput[]) ?? [];

    if (!Array.isArray(lines) || lines.length < 2) {
      return NextResponse.json(
        { error: "At least 2 lines are required" },
        { status: 400 }
      );
    }

    const totalDebit = lines.reduce((sum, l) => sum + (Number(l.debit) || 0), 0);
    const totalCredit = lines.reduce((sum, l) => sum + (Number(l.credit) || 0), 0);

    const tolerance = 0.001;
    if (Math.abs(totalDebit - totalCredit) > tolerance) {
      return NextResponse.json(
        { error: `Debits (${totalDebit.toFixed(2)}) must equal credits (${totalCredit.toFixed(2)})` },
        { status: 400 }
      );
    }

    const date = dateStr ? new Date(dateStr) : new Date();
    if (Number.isNaN(date.getTime())) {
      return NextResponse.json(
        { error: "Invalid date" },
        { status: 400 }
      );
    }

    const entry = await prisma.$transaction(async (tx) => {
      const journalEntry = await tx.journalEntry.create({
        data: {
          shopId,
          reference,
          date,
          memo,
        },
      });

      for (const line of lines) {
        const accountId = Number(line.accountId);
        const debit = Number(line.debit) || 0;
        const credit = Number(line.credit) || 0;

        if (!accountId) {
          throw new Error("Invalid accountId");
        }

        const account = await tx.chartOfAccount.findFirst({
          where: { id: accountId, shopId },
        });
        if (!account) {
          throw new Error(`Account ${accountId} not found`);
        }

        await tx.journalLine.create({
          data: {
            journalEntryId: journalEntry.id,
            accountId,
            debit,
            credit,
          },
        });
      }

      return tx.journalEntry.findUnique({
        where: { id: journalEntry.id },
        include: { lines: { include: { account: true } } },
      });
    });

    return NextResponse.json(entry);
  } catch (error) {
    console.error("[Journal POST]", error);
    const msg = error instanceof Error ? error.message : "Failed to create journal entry";
    return NextResponse.json(
      { error: msg },
      { status: 500 }
    );
  }
}
