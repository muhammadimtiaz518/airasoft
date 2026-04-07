/*
 * Airasoft Khata System
 * Status: LOCKED MODULE
 * Version: v1.0
 *
 * This module is finalized and should not be modified unless fixing bugs.
 * Do not change database schema or core logic without version upgrade.
 */
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireOwnerOrManager } from "@/lib/staff-security";
import { KHATA_TYPES, recalcCustomerBalance } from "@/lib/khata-balance";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/khata/transactions/[id]
 * Update transaction; recalc customer balance.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { shopId } = await requireOwnerOrManager(request);
    const id = parseInt((await params).id, 10);
    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const tx = await prisma.khataTransaction.findFirst({
      where: { id },
      include: { customer: true },
    });
    if (!tx || tx.customer.shopId !== shopId) {
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const { type, amount, note, date: dateInput } = body;

    const typeToUse = type !== undefined ? type : tx.type;
    const amountToUse = amount !== undefined ? parseFloat(String(amount)) || 0 : tx.amount;

    if (type !== undefined && !KHATA_TYPES.includes(type)) {
      return NextResponse.json({ error: "Invalid type" }, { status: 400 });
    }
    if (amount !== undefined) {
      if (amountToUse < 0) return NextResponse.json({ error: "Amount cannot be negative" }, { status: 400 });
      if (typeToUse !== "note" && amountToUse <= 0) {
        return NextResponse.json({ error: "Amount must be positive" }, { status: 400 });
      }
    }

    let entryDate: Date | undefined;
    if (dateInput != null && dateInput !== "") {
      const parsed = new Date(dateInput);
      if (!Number.isNaN(parsed.getTime())) entryDate = parsed;
    }

    const data: { type?: string; amount?: number; note?: string | null; date?: Date } = {
      type: typeToUse,
      amount: amountToUse,
      note: note !== undefined ? (note ? String(note).trim() : null) : tx.note,
      ...(entryDate !== undefined && { date: entryDate }),
    };
    await prisma.khataTransaction.update({
      where: { id },
      data,
    });

    await recalcCustomerBalance(tx.customerId);
    const updated = await prisma.khataTransaction.findUnique({
      where: { id },
      include: { customer: true },
    });
    return NextResponse.json(updated);
  } catch (e) {
    if ((e as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((e as Error).message === "FORBIDDEN_KHATA") {
      return NextResponse.json({ error: "Khata is only available to owner and manager" }, { status: 403 });
    }
    console.error("[Khata Transaction PATCH]", e);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

/**
 * DELETE /api/khata/transactions/[id]
 * Delete transaction; recalc customer balance.
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { shopId } = await requireOwnerOrManager(request);
    const payload = await getPayloadFromRequest(request);
    const { blockIfDemoWrites } = await import("@/lib/demo-shop-restrictions");
    const demoBlock = await blockIfDemoWrites(shopId, payload);
    if (demoBlock) return demoBlock;

    const id = parseInt((await params).id, 10);
    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const tx = await prisma.khataTransaction.findFirst({
      where: { id },
      include: { customer: true },
    });
    if (!tx || tx.customer.shopId !== shopId) {
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }

    const customerId = tx.customerId;
    await prisma.khataTransaction.delete({ where: { id } });
    await recalcCustomerBalance(customerId);

    return NextResponse.json({ ok: true });
  } catch (e) {
    if ((e as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((e as Error).message === "FORBIDDEN_KHATA") {
      return NextResponse.json({ error: "Khata is only available to owner and manager" }, { status: 403 });
    }
    console.error("[Khata Transaction DELETE]", e);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
