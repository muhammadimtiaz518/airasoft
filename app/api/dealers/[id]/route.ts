import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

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
      include: {
        sales: {
          orderBy: { date: "desc" },
          include: {
            lines: { select: { id: true, salePrice: true, costPrice: true, isReturned: true } },
          },
        },
        dealerReturns: { orderBy: { date: "desc" }, take: 20 },
      },
    });

    if (!dealer) {
      return NextResponse.json({ error: "Dealer not found" }, { status: 404 });
    }

    // Prefer DealerLedger for dealers; fallback to LedgerEntry for legacy data
    const dealerLedgers = await prisma.dealerLedger.findMany({
      where: { dealerId: id, shopId },
      orderBy: [{ date: "asc" }, { id: "asc" }],
    });

    let ledgerEntries: { id: string; type: string; description: string | null; debit: number; credit: number; balance: number; createdAt: string }[];
    let paymentHistory: { id: string; description: string | null; credit: number; createdAt: string }[];

    if (dealerLedgers.length > 0) {
      ledgerEntries = dealerLedgers.map((l) => ({
        id: String(l.id),
        type: l.referenceType ?? "SALE",
        description: l.description,
        debit: l.debit,
        credit: l.credit,
        balance: l.balance,
        createdAt: l.date.toISOString(),
      }));
      paymentHistory = dealerLedgers
        .filter((l) => l.referenceType === "PAYMENT")
        .slice(-20)
        .reverse()
        .map((l) => ({
          id: String(l.id),
          description: l.description,
          credit: l.credit,
          createdAt: l.date.toISOString(),
        }));
    } else {
      try {
        const legacyEntries = await prisma.ledgerEntry.findMany({
          where: { shopId, partyType: "DEALER", partyId: String(id) },
          orderBy: { createdAt: "asc" },
        });
        ledgerEntries = legacyEntries.map((e) => ({
          id: e.id,
          type: e.type,
          description: e.description,
          debit: e.debit,
          credit: e.credit,
          balance: e.balance,
          createdAt: e.createdAt.toISOString(),
        }));
        const legacyPayments = await prisma.ledgerEntry.findMany({
          where: { shopId, partyType: "DEALER", partyId: String(id), type: "PAYMENT" },
          orderBy: { createdAt: "desc" },
          take: 20,
        });
        paymentHistory = legacyPayments.map((e) => ({
          id: e.id,
          description: e.description,
          credit: e.credit,
          createdAt: e.createdAt.toISOString(),
        }));
      } catch (legacyErr) {
        console.warn("[Dealers GET id] LedgerEntry fallback failed:", legacyErr);
        ledgerEntries = [];
        paymentHistory = [];
      }
    }

    return NextResponse.json({
      ...dealer,
      ledgerEntries,
      paymentHistory,
    });
  } catch (error) {
    console.error("[Dealers GET id]", error);
    return NextResponse.json(
      { error: "Failed to fetch dealer" },
      { status: 500 }
    );
  }
}
