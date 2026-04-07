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
import { requireOwnerOrManager } from "@/lib/staff-security";
import { BALANCE_DELTA, KHATA_TYPES, recalcCustomerBalance } from "@/lib/khata-balance";

export const dynamic = "force-dynamic";

/**
 * POST /api/khata/transactions
 * Owner and Manager only.
 */
export async function POST(request: NextRequest) {
  try {
    const { shopId } = await requireOwnerOrManager(request);
    const body = await request.json().catch(() => ({}));
    const { customerId, type, amount, note, source, date: dateInput } = body || {};

    if (!customerId || !type || !KHATA_TYPES.includes(type)) {
      return NextResponse.json({ error: "customerId and valid type required" }, { status: 400 });
    }
    const amt = parseFloat(String(amount)) || 0;
    if (amt < 0) {
      return NextResponse.json({ error: "Amount cannot be negative" }, { status: 400 });
    }
    if (type !== "note" && amt <= 0) {
      return NextResponse.json({ error: "Amount must be positive" }, { status: 400 });
    }

    const customer = await prisma.khataCustomer.findFirst({
      where: { id: Number(customerId), shopId },
    });
    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    let entryDate: Date | undefined;
    if (dateInput != null && dateInput !== "") {
      const parsed = new Date(dateInput);
      if (!Number.isNaN(parsed.getTime())) entryDate = parsed;
    }
    if (entryDate == null) entryDate = new Date();

    const tx = await prisma.khataTransaction.create({
      data: {
        customerId: customer.id,
        type,
        amount: amt,
        balance: 0,
        note: note ? String(note).trim() : null,
        source: source ? String(source).trim() : "MANUAL",
        date: entryDate,
      },
    });

    await recalcCustomerBalance(customer.id);

    const updated = await prisma.khataTransaction.findUnique({
      where: { id: tx.id },
    });
    return NextResponse.json(updated ?? tx);
  } catch (e) {
    if ((e as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((e as Error).message === "FORBIDDEN_KHATA") {
      return NextResponse.json({ error: "Khata is only available to owner and manager" }, { status: 403 });
    }
    const err = e as Error;
    console.error("[Khata Transactions POST]", err);
    const message = err.message || "Failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
