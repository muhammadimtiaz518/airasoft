import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { createLedgerEntry } from "@/lib/ledger-engine";

// POST /api/suppliers/[id]/payment - add supplier payment
export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const { id: supplierId } = await params;
    const body = await request.json();
    const amount = Number(body.amount) || 0;
    const paymentMethod = (body.paymentMethod as string)?.trim() || "Cash";
    const note = (body.note as string)?.trim() || null;

    if (amount <= 0) {
      return NextResponse.json(
        { error: "Amount must be greater than 0" },
        { status: 400 }
      );
    }

    const supplier = await prisma.supplier.findFirst({
      where: { id: supplierId, shopId },
    });
    if (!supplier) {
      return NextResponse.json({ error: "Supplier not found" }, { status: 404 });
    }

    const lastEntry = await prisma.ledgerEntry.findFirst({
      where: { shopId, partyType: "SUPPLIER", partyId: supplierId },
      orderBy: { createdAt: "desc" },
      select: { balance: true },
    });
    const lastBalance = lastEntry?.balance ?? 0;
    const newBalance = lastBalance - amount;

    const description =
      note || `Payment via ${paymentMethod}`;

    await prisma.$transaction(async (tx) => {
      await tx.ledgerEntry.create({
        data: {
          shopId,
          partyType: "SUPPLIER",
          partyId: supplierId,
          type: "PAYMENT",
          description,
          debit: 0,
          credit: amount,
          balance: newBalance,
        },
      });

      await createLedgerEntry(tx, {
        shopId,
        entityType: "SUPPLIER",
        entityId: supplierId,
        date: new Date(),
        description,
        debit: 0,
        credit: amount,
        referenceType: "PAYMENT",
      });
    });

    return NextResponse.json({
      success: true,
      message: "Payment recorded",
      balance: newBalance,
    });
  } catch (error) {
    console.error("[Suppliers Payment POST]", error);
    return NextResponse.json(
      { error: "Failed to record payment" },
      { status: 500 }
    );
  }
}
