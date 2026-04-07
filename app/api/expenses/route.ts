import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const dateStr = searchParams.get("date");
    const fromStr = searchParams.get("from");
    const toStr = searchParams.get("to");

    const where: { shopId: number; date?: { gte?: Date; lte?: Date } } = { shopId };

    if (dateStr) {
      const d = new Date(dateStr);
      d.setHours(0, 0, 0, 0);
      const next = new Date(d);
      next.setDate(next.getDate() + 1);
      where.date = { gte: d, lte: new Date(next.getTime() - 1) };
    } else if (fromStr && toStr) {
      const from = new Date(fromStr);
      from.setHours(0, 0, 0, 0);
      const to = new Date(toStr);
      to.setHours(23, 59, 59, 999);
      where.date = { gte: from, lte: to };
    }

    const expenses = await prisma.expense.findMany({
      where,
      orderBy: { date: "desc" },
    });
    return NextResponse.json(expenses);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Expenses GET]", error);
    return NextResponse.json({ error: "Failed to fetch expenses" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const body = await request.json();
    const { date, amount, description, category, expenseType, note } = body;

    if (!date || amount == null || !description || typeof description !== "string" || description.trim() === "") {
      return NextResponse.json(
        { error: "date, amount, and description are required" },
        { status: 400 }
      );
    }

    const validTypes = ["SHOP_EXPENSE", "HOME_WITHDRAWAL", "STAFF_PAYMENT", "OWNER_WITHDRAWAL"];
    const typeVal =
      expenseType != null && validTypes.includes(String(expenseType).trim())
        ? String(expenseType).trim()
        : null;

    const d = new Date(date);
    if (Number.isNaN(d.getTime())) {
      return NextResponse.json({ error: "Invalid date" }, { status: 400 });
    }
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt < 0) {
      return NextResponse.json({ error: "amount must be a non-negative number" }, { status: 400 });
    }

    const expense = await prisma.expense.create({
      data: {
        shopId,
        date: d,
        amount: amt,
        description: String(description).trim(),
        expenseType: typeVal,
        category: category != null && String(category).trim() !== "" ? String(category).trim() : null,
        note: note != null && String(note).trim() !== "" ? String(note).trim() : null,
      },
    });
    return NextResponse.json(expense);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Expenses POST]", error);
    return NextResponse.json({ error: "Failed to create expense" }, { status: 500 });
  }
}
