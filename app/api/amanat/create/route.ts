import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireValidShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

const ALLOWED_ROLES = ["OWNER", "MANAGER", "SHOP_ADMIN"];

/**
 * POST /api/amanat/create
 * Create an amanat record. Body: { customerName, phone?, amount, description?, date? }
 */
export async function POST(request: NextRequest) {
  try {
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!ALLOWED_ROLES.includes(payload.role)) {
      return NextResponse.json({ error: "Khata is only available to owner and manager" }, { status: 403 });
    }
    let shopId: number;
    try {
      shopId = await requireValidShopId(request);
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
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
      return NextResponse.json({ error: "Amount must be a positive number" }, { status: 400 });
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
    console.error("[Amanat Create POST]", e);
    const message = e instanceof Error ? e.message : "Failed to create amanat";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
