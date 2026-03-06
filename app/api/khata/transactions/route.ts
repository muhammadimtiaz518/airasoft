import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOwnerOrManager } from "@/lib/staff-security";

const TYPES = ["credit", "debit", "amanat", "withdraw", "note", "pos_sale"] as const;

/** credit = bought on loan (+), debit = paid (-), amanat = deposit (-), withdraw = returned (+), pos_sale = POS credit (+) */
const BALANCE_DELTA: Record<string, number> = {
  credit: 1,
  debit: -1,
  amanat: -1,
  withdraw: 1,
  note: 0,
  pos_sale: 1,
};

/**
 * POST /api/khata/transactions
 * Owner and Manager only.
 */
export async function POST(request: NextRequest) {
  try {
    const { shopId } = await requireOwnerOrManager(request);
    const body = await request.json();
    const { customerId, type, amount, note, source } = body;

    if (!customerId || !type || !TYPES.includes(type)) {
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

    const delta = BALANCE_DELTA[type] ?? 0;
    const newBalance = customer.balance + delta * (type === "note" ? 0 : amt);

    const tx = await prisma.khataTransaction.create({
      data: {
        customerId: customer.id,
        type,
        amount: amt,
        balance: newBalance,
        note: note ? String(note).trim() : null,
        source: source ? String(source).trim() : "MANUAL",
      },
    });

    await prisma.khataCustomer.update({
      where: { id: customer.id },
      data: { balance: newBalance },
    });

    return NextResponse.json(tx);
  } catch (e) {
    if ((e as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((e as Error).message === "FORBIDDEN_KHATA") {
      return NextResponse.json({ error: "Khata is only available to owner and manager" }, { status: 403 });
    }
    console.error("[Khata Transactions POST]", e);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
