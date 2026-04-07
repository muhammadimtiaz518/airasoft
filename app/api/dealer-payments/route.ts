import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { createLedgerEntry } from "@/lib/ledger-engine";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    { error: "Method not allowed. Use POST to record a payment." },
    { status: 405 }
  );
}

export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const body = await request.json();
    const dealerId = body.dealerId;
    const amount = Number(body.amount) || 0;
    const paymentMethod = body.paymentMethod?.trim() || "Cash";
    const notes = body.notes?.trim() || null;

    if (!dealerId) {
      return NextResponse.json(
        { error: "dealerId is required" },
        { status: 400 }
      );
    }

    if (amount <= 0) {
      return NextResponse.json(
        { error: "amount must be greater than 0" },
        { status: 400 }
      );
    }

    const dealerIdNum = Number(dealerId);
    if (Number.isNaN(dealerIdNum) || dealerIdNum <= 0) {
      return NextResponse.json(
        { error: "dealerId must be a valid positive number" },
        { status: 400 }
      );
    }

    const dealer = await prisma.customer.findFirst({
      where: { id: dealerIdNum, shopId },
    });

    if (!dealer) {
      return NextResponse.json(
        { error: "Dealer not found" },
        { status: 404 }
      );
    }

    if (dealer.type !== "DEALER") {
      return NextResponse.json(
        { error: "Customer is not a dealer" },
        { status: 400 }
      );
    }

    const partyId = String(dealerIdNum);

    const result = await prisma.$transaction(async (tx) => {
      const lastEntry = await tx.ledgerEntry.findFirst({
        where: { shopId, partyType: "DEALER", partyId },
        orderBy: { createdAt: "desc" },
        select: { balance: true },
      });

      const lastBalance = lastEntry?.balance ?? 0;
      const newBalance = lastBalance - amount;

      const description = notes
        ? `Dealer Payment (${paymentMethod}): ${notes}`
        : `Dealer Payment (${paymentMethod})`;

      await tx.ledgerEntry.create({
        data: {
          shopId,
          partyType: "DEALER",
          partyId,
          type: "PAYMENT",
          description,
          debit: 0,
          credit: amount,
          balance: newBalance,
        },
      });

      // DealerLedger (dealer khata)
      const lastLedger = await tx.dealerLedger.findFirst({
        where: { dealerId: dealerIdNum, shopId },
        orderBy: [{ date: "desc" }, { id: "desc" }],
        select: { balance: true },
      });
      const ledgerBalance = (lastLedger?.balance ?? 0) - amount;

      await tx.dealerLedger.create({
        data: {
          dealerId: dealerIdNum,
          shopId,
          description,
          debit: 0,
          credit: amount,
          balance: ledgerBalance,
          referenceType: "PAYMENT",
          referenceId: null,
        },
      });

      // Universal Ledger (Ledger table)
      await createLedgerEntry(tx, {
        shopId,
        entityType: "DEALER",
        entityId: String(dealerIdNum),
        description,
        debit: 0,
        credit: amount,
        referenceType: "PAYMENT",
      });

      await tx.customer.update({
        where: { id: dealerIdNum, shopId },
        data: { balance: ledgerBalance },
      });

      return { newBalance: ledgerBalance };
    });

    return NextResponse.json({
      success: true,
      newBalance: result.newBalance,
    });
  } catch (error) {
    console.error("[Dealer payments POST]", error);
    return NextResponse.json(
      { error: "Failed to record dealer payment" },
      { status: 500 }
    );
  }
}
