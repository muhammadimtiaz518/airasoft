import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { createLedgerEntry } from "@/lib/ledger-engine";

// GET /api/ledger?supplierId=xxx | ?partyType=SUPPLIER&partyId=xxx | ?partyType=CUSTOMER&partyId=xxx | ?partyType=DEALER&partyId=xxx
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const supplierId = request.nextUrl.searchParams.get("supplierId");
    const partyType = request.nextUrl.searchParams.get("partyType");
    const partyId = request.nextUrl.searchParams.get("partyId");

    const pt = partyType ?? (supplierId ? "SUPPLIER" : null);
    const pid = partyId ?? supplierId;

    if (!pt || !pid) {
      return NextResponse.json(
        { error: "supplierId or (partyType and partyId) query parameters are required" },
        { status: 400 }
      );
    }

    const validPartyTypes = ["SUPPLIER", "CUSTOMER", "DEALER"];
    if (!validPartyTypes.includes(pt)) {
      return NextResponse.json(
        { error: "partyType must be SUPPLIER, CUSTOMER, or DEALER" },
        { status: 400 }
      );
    }

    const entries = await prisma.ledgerEntry.findMany({
      where: { shopId, partyType: pt as "SUPPLIER" | "CUSTOMER" | "DEALER", partyId: pid },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({ entries });
  } catch (error) {
    console.error("[Ledger GET]", error);
    return NextResponse.json(
      { error: "Failed to fetch ledger entries" },
      { status: 500 }
    );
  }
}

// POST /api/ledger
export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const body = await request.json();
    const { supplierId, partyType, partyId, type, description, debit = 0, credit = 0, referenceId } = body;

    const pt = partyType ?? (supplierId ? "SUPPLIER" : null);
    const pid = partyId ?? supplierId;

    if (!pt || !pid || !type) {
      return NextResponse.json(
        { error: "partyType, partyId (or supplierId), and type are required" },
        { status: 400 }
      );
    }

    const validTypes = ["PURCHASE", "PAYMENT", "ADJUSTMENT", "SALE"];
    if (!validTypes.includes(type)) {
      return NextResponse.json(
        { error: "type must be PURCHASE, PAYMENT, ADJUSTMENT, or SALE" },
        { status: 400 }
      );
    }

    const debitVal = Number(debit) || 0;
    const creditVal = Number(credit) || 0;

    const lastEntry = await prisma.ledgerEntry.findFirst({
      where: { shopId, partyType: pt as "SUPPLIER" | "CUSTOMER" | "DEALER", partyId: pid },
      orderBy: { createdAt: "desc" },
      select: { balance: true },
    });

    const lastBalance = lastEntry?.balance ?? 0;
    const newBalance = lastBalance + debitVal - creditVal;

    const entry = await prisma.ledgerEntry.create({
      data: {
        shopId,
        partyType: pt as "SUPPLIER" | "CUSTOMER" | "DEALER",
        partyId: pid,
        type: type as "PURCHASE" | "PAYMENT" | "ADJUSTMENT" | "SALE",
        description: description ?? null,
        debit: debitVal,
        credit: creditVal,
        balance: newBalance,
        referenceId: referenceId ?? null,
      },
    });

    const entityType = pt === "SUPPLIER" ? "SUPPLIER" : pt === "DEALER" ? "DEALER" : "CUSTOMER";
    await createLedgerEntry(prisma, {
      shopId,
      entityType,
      entityId: pid,
      description: description ?? "Manual entry",
      debit: debitVal,
      credit: creditVal,
      referenceType: type as "SALE" | "PURCHASE" | "PAYMENT" | "ADJUSTMENT",
      referenceId: referenceId ?? null,
    });

    if ((pt === "CUSTOMER" || pt === "DEALER") && /^\d+$/.test(pid)) {
      await prisma.customer.updateMany({
        where: { id: Number(pid), shopId },
        data: { balance: newBalance },
      });
    }

    return NextResponse.json(entry);
  } catch (error: unknown) {
    console.error("[Ledger POST]", error);
    const prismaError = error as { code?: string };
    if (prismaError.code === "P2003") {
      return NextResponse.json(
        { error: "Party not found. Ensure the party exists before adding ledger entries." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Failed to create ledger entry" },
      { status: 500 }
    );
  }
}
