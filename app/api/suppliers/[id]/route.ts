import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

// GET /api/suppliers/[id] - get supplier with summary (totalPurchase, totalPaid, remainingBalance)
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const { id } = await params;

    const supplier = await prisma.supplier.findFirst({
      where: { id, shopId },
      select: { id: true, name: true, phone: true, address: true },
    });
    if (!supplier) {
      return NextResponse.json({ error: "Supplier not found" }, { status: 404 });
    }

    const entries = await prisma.ledgerEntry.findMany({
      where: { shopId, partyType: "SUPPLIER", partyId: id },
      orderBy: { createdAt: "asc" },
      select: { type: true, debit: true, credit: true, balance: true },
    });

    const totalPurchase = entries
      .filter((e) => e.type === "PURCHASE")
      .reduce((s, e) => s + e.debit, 0);
    const totalPaid = entries
      .filter((e) => e.type === "PAYMENT")
      .reduce((s, e) => s + e.credit, 0);
    const remainingBalance =
      entries.length > 0 ? entries[entries.length - 1].balance : 0;

    return NextResponse.json({
      ...supplier,
      totalPurchase,
      totalPaid,
      remainingBalance,
    });
  } catch (error) {
    console.error("[Suppliers GET id]", error);
    return NextResponse.json(
      { error: "Failed to fetch supplier" },
      { status: 500 }
    );
  }
}
