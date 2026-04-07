import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const id = Number((await params).id);
    if (!id) {
      return NextResponse.json({ error: "Invalid customer id" }, { status: 400 });
    }

    const body = await request.json();
    const updates: {
      name?: string;
      shopName?: string | null;
      phone?: string | null;
      whatsapp?: string | null;
      address?: string | null;
      city?: string | null;
      creditLimit?: number | null;
      type?: "WALK_IN" | "REGULAR" | "DEALER";
      status?: "ACTIVE" | "BLOCKED";
      notes?: string | null;
    } = {};
    if (typeof body.name === "string") updates.name = body.name.trim();
    if (body.shopName !== undefined) updates.shopName = body.shopName ? String(body.shopName).trim() || null : null;
    if (body.phone !== undefined) updates.phone = body.phone ? String(body.phone).trim() || null : null;
    if (body.whatsapp !== undefined) updates.whatsapp = body.whatsapp ? String(body.whatsapp).trim() || null : null;
    if (body.address !== undefined) updates.address = body.address ? String(body.address).trim() || null : null;
    if (body.city !== undefined) updates.city = body.city ? String(body.city).trim() || null : null;
    if (body.creditLimit !== undefined) {
      updates.creditLimit =
        body.creditLimit == null || body.creditLimit === ""
          ? null
          : Number(body.creditLimit);
    }
    if (["WALK_IN", "REGULAR", "DEALER"].includes(String(body.type || "").toUpperCase())) {
      updates.type = String(body.type).toUpperCase() as "WALK_IN" | "REGULAR" | "DEALER";
    }
    if (["ACTIVE", "BLOCKED"].includes(String(body.status || "").toUpperCase())) {
      updates.status = String(body.status).toUpperCase() as "ACTIVE" | "BLOCKED";
    }
    if (body.notes !== undefined) {
      updates.notes = body.notes ? String(body.notes).trim() || null : null;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No updates provided" }, { status: 400 });
    }

    const { count } = await prisma.customer.updateMany({
      where: { id, shopId },
      data: updates,
    });
    if (count === 0) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }
    const customer = await prisma.customer.findUnique({
      where: { id },
    });
    return NextResponse.json(customer!);
  } catch (error) {
    console.error("[Customers PATCH]", error);
    return NextResponse.json({ error: "Failed to update customer" }, { status: 500 });
  }
}
