import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

// GET /api/dealers/[id]/ledger?from=...&to=...&type=...&invoice=...
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const id = Number((await params).id);
    if (!id) {
      return NextResponse.json({ error: "Invalid dealer id" }, { status: 400 });
    }

    const dealer = await prisma.customer.findFirst({
      where: { id, shopId, type: "DEALER" },
      select: { id: true },
    });
    if (!dealer) {
      return NextResponse.json({ error: "Dealer not found" }, { status: 404 });
    }

    const from = request.nextUrl.searchParams.get("from");
    const to = request.nextUrl.searchParams.get("to");
    const type = request.nextUrl.searchParams.get("type"); // SALE | PAYMENT | ADJUSTMENT | RETURN
    const invoice = request.nextUrl.searchParams.get("invoice"); // partial match on description

    const where: Record<string, unknown> = { dealerId: id, shopId };
    if (from || to) {
      where.date = {};
      if (from) (where.date as Record<string, Date>).gte = new Date(from);
      if (to) {
        const toDate = new Date(to);
        toDate.setHours(23, 59, 59, 999);
        (where.date as Record<string, Date>).lte = toDate;
      }
    }
    if (type) where.referenceType = type;
    if (invoice && invoice.trim()) {
      where.description = { contains: invoice.trim(), mode: "insensitive" as const };
    }

    // Prefer Universal Ledger (Ledger table), then DealerLedger, then LedgerEntry
    const ledgerWhere: Record<string, unknown> = { shopId, entityType: "DEALER", entityId: String(id) };
    if (from || to) {
      ledgerWhere.date = {};
      if (from) (ledgerWhere.date as Record<string, Date>).gte = new Date(from);
      if (to) {
        const toDate = new Date(to);
        toDate.setHours(23, 59, 59, 999);
        (ledgerWhere.date as Record<string, Date>).lte = toDate;
      }
    }
    if (type) ledgerWhere.referenceType = type;
    if (invoice && invoice.trim()) {
      ledgerWhere.description = { contains: invoice.trim(), mode: "insensitive" as const };
    }

    const ledgerRows = await prisma.ledger.findMany({
      where: ledgerWhere,
      orderBy: [{ date: "asc" }, { id: "asc" }],
    });

    let entries =
      ledgerRows.length > 0
        ? ledgerRows.map((l) => ({
            id: l.id,
            date: l.date,
            description: l.description,
            debit: l.debit,
            credit: l.credit,
            balance: l.balance,
            referenceType: l.referenceType,
            referenceId: l.referenceId,
          }))
        : await prisma.dealerLedger.findMany({
            where,
            orderBy: [{ date: "asc" }, { id: "asc" }],
          });

    // Fallback to LedgerEntry for dealers with no Ledger/DealerLedger yet (legacy)
    if (entries.length === 0 && !type && !invoice) {
      const ledgerEntries = await prisma.ledgerEntry.findMany({
        where: { shopId, partyType: "DEALER", partyId: String(id) },
        orderBy: { createdAt: "asc" },
      });
      entries = ledgerEntries.map((e, i) => ({
        id: -(i + 1),
        dealerId: id,
        date: e.createdAt,
        description: e.description ?? "",
        debit: e.debit,
        credit: e.credit,
        balance: e.balance,
        referenceType: e.type,
        referenceId: e.referenceId,
        shopId,
        createdAt: e.createdAt,
      })) as typeof entries;
    }

    return NextResponse.json({ entries });
  } catch (error) {
    console.error("[Dealers Ledger GET]", error);
    return NextResponse.json(
      { error: "Failed to fetch dealer ledger" },
      { status: 500 }
    );
  }
}
