import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const id = Number((await params).id);
    if (!Number.isInteger(id) || id < 1) {
      return NextResponse.json({ error: "Invalid expense id" }, { status: 400 });
    }

    const existing = await prisma.expense.findFirst({ where: { id, shopId } });
    if (!existing) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }

    const body = await request.json();
    const { date, amount, description, category, expenseType, note } = body;

    const validTypes = ["SHOP_EXPENSE", "HOME_WITHDRAWAL", "STAFF_PAYMENT", "OWNER_WITHDRAWAL"];
    const data: {
      date?: Date;
      amount?: number;
      description?: string;
      category?: string | null;
      expenseType?: string | null;
      note?: string | null;
    } = {};
    if (date !== undefined) {
      const d = new Date(date);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ error: "Invalid date" }, { status: 400 });
      }
      data.date = d;
    }
    if (amount !== undefined) {
      const amt = Number(amount);
      if (!Number.isFinite(amt) || amt < 0) {
        return NextResponse.json({ error: "amount must be a non-negative number" }, { status: 400 });
      }
      data.amount = amt;
    }
    if (description !== undefined) {
      if (typeof description !== "string" || description.trim() === "") {
        return NextResponse.json({ error: "description is required" }, { status: 400 });
      }
      data.description = description.trim();
    }
    if (category !== undefined) {
      data.category = category != null && String(category).trim() !== "" ? String(category).trim() : null;
    }
    if (expenseType !== undefined) {
      data.expenseType =
        expenseType != null && validTypes.includes(String(expenseType).trim())
          ? String(expenseType).trim()
          : null;
    }
    if (note !== undefined) {
      data.note = note != null && String(note).trim() !== "" ? String(note).trim() : null;
    }

    const expense = await prisma.expense.update({
      where: { id },
      data,
    });
    return NextResponse.json(expense);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Expenses PATCH]", error);
    return NextResponse.json({ error: "Failed to update expense" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    const { blockIfDemoWrites } = await import("@/lib/demo-shop-restrictions");
    const demoBlock = await blockIfDemoWrites(shopId, payload);
    if (demoBlock) return demoBlock;

    const id = Number((await params).id);
    if (!Number.isInteger(id) || id < 1) {
      return NextResponse.json({ error: "Invalid expense id" }, { status: 400 });
    }

    const existing = await prisma.expense.findFirst({ where: { id, shopId } });
    if (!existing) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }

    await prisma.expense.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Expenses DELETE]", error);
    return NextResponse.json({ error: "Failed to delete expense" }, { status: 500 });
  }
}
