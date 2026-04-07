import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { requireOwner } from "@/lib/staff-security";

export const dynamic = "force-dynamic";

/**
 * GET /api/islamic-finance/zakat/payments
 * List zakat payments. Owner only.
 */
export async function GET(request: NextRequest) {
  try {
    await requireOwner(request);
    const shopId = await requireShopId(request);

    const payments = await prisma.zakatPayment.findMany({
      where: { shopId },
      orderBy: { date: "desc" },
      take: 100,
    });

    return NextResponse.json(payments);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN_OWNER_ONLY") {
      return NextResponse.json({ error: "Owner access required" }, { status: 403 });
    }
    console.error("[Zakat Payments GET]", error);
    return NextResponse.json({ error: "Failed to fetch payments" }, { status: 500 });
  }
}

/**
 * POST /api/islamic-finance/zakat/payments
 * Record zakat payment. Owner only.
 */
export async function POST(request: NextRequest) {
  try {
    await requireOwner(request);
    const shopId = await requireShopId(request);

    const body = await request.json();
    const { amount, date, notes } = body;

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: "Valid amount required" }, { status: 400 });
    }

    const payment = await prisma.zakatPayment.create({
      data: {
        shopId,
        amount: Number(amount),
        date: date ? new Date(String(date)) : new Date(),
        notes: notes ? String(notes).trim() : null,
      },
    });

    return NextResponse.json(payment);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN_OWNER_ONLY") {
      return NextResponse.json({ error: "Owner access required" }, { status: 403 });
    }
    console.error("[Zakat Payments POST]", error);
    return NextResponse.json({ error: "Failed to record payment" }, { status: 500 });
  }
}
