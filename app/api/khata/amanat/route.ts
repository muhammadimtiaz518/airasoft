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

export const dynamic = "force-dynamic";

/**
 * GET /api/khata/amanat
 * Returns amanat (deposit) transactions for the shop. Owner and Manager only.
 */
export async function GET(request: NextRequest) {
  try {
    const { shopId } = await requireOwnerOrManager(request);

    const transactions = await prisma.khataTransaction.findMany({
      where: {
        type: "amanat",
        customer: { shopId },
      },
      include: {
        customer: { select: { id: true, name: true, phone: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 500,
    });

    const list = transactions.map((tx) => ({
      id: tx.id,
      customerId: tx.customerId,
      customerName: tx.customer.name,
      customerPhone: tx.customer.phone,
      amount: tx.amount,
      note: tx.note,
      date: tx.date instanceof Date ? tx.date.toISOString() : tx.date,
      createdAt: tx.createdAt instanceof Date ? tx.createdAt.toISOString() : tx.createdAt,
    }));

    return NextResponse.json(list);
  } catch (e) {
    if ((e as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((e as Error).message === "FORBIDDEN_KHATA") {
      return NextResponse.json({ error: "Khata is only available to owner and manager" }, { status: 403 });
    }
    const err = e as Error;
    console.error("[Khata Amanat GET]", err);
    return NextResponse.json(
      { error: err.message || "Failed to load amanat records" },
      { status: 500 }
    );
  }
}
