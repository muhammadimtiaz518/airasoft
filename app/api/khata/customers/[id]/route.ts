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
 * GET /api/khata/customers/[id]
 * Owner and Manager only. Returns customer with transactions.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { shopId } = await requireOwnerOrManager(request);
    const id = parseInt((await params).id, 10);
    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const customer = await prisma.khataCustomer.findFirst({
      where: { id, shopId },
      include: {
        transactions: { orderBy: { id: "asc" }, take: 500 },
      },
    });

    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const effectiveDate = (tx: { date: Date | null; createdAt: Date }) =>
      tx.date ? tx.date.getTime() : new Date(tx.createdAt).getTime();
    customer.transactions.sort(
      (a, b) => effectiveDate(a) - effectiveDate(b) || a.id - b.id
    );

    return NextResponse.json(customer);
  } catch (e) {
    if ((e as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((e as Error).message === "FORBIDDEN_KHATA") {
      return NextResponse.json({ error: "Khata is only available to owner and manager" }, { status: 403 });
    }
    console.error("[Khata Customer GET]", e);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

/**
 * PATCH /api/khata/customers/[id]
 * Owner and Manager only. Update customer.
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

    const body = await request.json();
    const { name, phone, address, notes } = body;

    const customer = await prisma.khataCustomer.findFirst({
      where: { id, shopId },
    });
    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const updated = await prisma.khataCustomer.update({
      where: { id },
      data: {
        ...(name != null && { name: String(name).trim() }),
        ...(phone != null && { phone: phone ? String(phone).trim() : null }),
        ...(address != null && { address: address ? String(address).trim() : null }),
        ...(notes != null && { notes: notes ? String(notes).trim() : null }),
      },
    });

    return NextResponse.json(updated);
  } catch (e) {
    if ((e as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((e as Error).message === "FORBIDDEN_KHATA") {
      return NextResponse.json({ error: "Khata is only available to owner and manager" }, { status: 403 });
    }
    console.error("[Khata Customer PATCH]", e);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
