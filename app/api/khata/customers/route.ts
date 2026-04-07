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
 * GET /api/khata/customers?q=search
 * POST /api/khata/customers
 * Owner and Manager only.
 */
export async function GET(request: NextRequest) {
  try {
    const { shopId } = await requireOwnerOrManager(request);
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();

    const where = { shopId } as { shopId: number; OR?: Array<{ name?: { contains: string }; phone?: { contains: string } }> };
    if (q) {
      where.OR = [
        { name: { contains: q } },
        { phone: { contains: q } },
      ];
    }

    const customers = await prisma.khataCustomer.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(customers);
  } catch (e) {
    if ((e as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((e as Error).message === "FORBIDDEN_KHATA") {
      return NextResponse.json({ error: "Khata is only available to owner and manager" }, { status: 403 });
    }
    console.error("[Khata Customers GET]", e);
    return NextResponse.json(
      { error: (e as Error).message || "Failed to load customers" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { shopId } = await requireOwnerOrManager(request);
    const body = await request.json().catch(() => ({}));
    const { name, phone, address, notes } = body;

    if (!name?.trim()) {
      return NextResponse.json({ error: "Name required" }, { status: 400 });
    }

    const customer = await prisma.khataCustomer.create({
      data: {
        shopId,
        name: String(name).trim(),
        phone: phone ? String(phone).trim() : null,
        address: address ? String(address).trim() : null,
        notes: notes ? String(notes).trim() : null,
      },
    });

    return NextResponse.json(customer);
  } catch (e) {
    if ((e as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((e as Error).message === "FORBIDDEN_KHATA") {
      return NextResponse.json({ error: "Khata is only available to owner and manager" }, { status: 403 });
    }
    console.error("[Khata Customers POST]", e);
    return NextResponse.json(
      { error: (e as Error).message || "Failed to create customer" },
      { status: 500 }
    );
  }
}
