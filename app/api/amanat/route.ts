import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOwnerOrManager } from "@/lib/staff-security";

export const dynamic = "force-dynamic";

/**
 * GET /api/amanat?status=active
 * List amanat records for the shop. Owner and Manager only.
 */
export async function GET(request: NextRequest) {
  try {
    const { shopId } = await requireOwnerOrManager(request);
    const statusParam = (request.nextUrl.searchParams.get("status") || "active").toLowerCase();
    const status = statusParam === "returned" ? "returned" : "active";

    const records = await prisma.amanat.findMany({
      where: {
        shopId,
        status,
      },
      orderBy: { date: "desc" },
      take: 500,
    });

    const list = records.map((r) => ({
      id: r.id,
      customerName: r.customerName,
      customerPhone: r.phone,
      amount: r.amount,
      description: r.description,
      date: r.date instanceof Date ? r.date.toISOString() : r.date,
      status: r.status,
      createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
    }));

    return NextResponse.json(list);
  } catch (e) {
    if ((e as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((e as Error).message === "FORBIDDEN_KHATA") {
      return NextResponse.json({ error: "Khata is only available to owner and manager" }, { status: 403 });
    }
    console.error("[Amanat GET]", e);
    return NextResponse.json({ error: (e as Error).message || "Failed" }, { status: 500 });
  }
}

/**
 * POST /api/amanat - redirects to create; use POST /api/amanat/create for new records.
 */
export async function POST(request: NextRequest) {
  try {
    const { shopId } = await requireOwnerOrManager(request);
    const body = await request.json().catch(() => ({}));
    const { customerName, phone, amount, description, date: dateInput } = body;

    const name = customerName != null ? String(customerName).trim() : "";
    if (!name) {
      return NextResponse.json({ error: "Customer name is required" }, { status: 400 });
    }
    if (amount == null) {
      return NextResponse.json({ error: "Amount is required" }, { status: 400 });
    }
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      return NextResponse.json({ error: "Amount must be positive" }, { status: 400 });
    }

    let date: Date = new Date();
    if (dateInput != null && dateInput !== "") {
      const parsed = new Date(dateInput);
      if (!Number.isNaN(parsed.getTime())) date = parsed;
    }

    const record = await prisma.amanat.create({
      data: {
        shopId,
        customerName: name,
        phone: phone != null && String(phone).trim() !== "" ? String(phone).trim() : null,
        amount: amt,
        description: description != null && String(description).trim() !== "" ? String(description).trim() : null,
        date,
        status: "active",
      },
    });

    return NextResponse.json(record);
  } catch (e) {
    if ((e as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((e as Error).message === "FORBIDDEN_KHATA") {
      return NextResponse.json({ error: "Khata is only available to owner and manager" }, { status: 403 });
    }
    console.error("[Amanat POST]", e);
    return NextResponse.json({ error: (e as Error).message || "Failed" }, { status: 500 });
  }
}
