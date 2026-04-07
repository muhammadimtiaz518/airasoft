import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const shopId = await requireShopId(req);
    const { searchParams } = new URL(req.url);
    const partyType = searchParams.get("partyType");
    const partyId = searchParams.get("partyId");

    if (!partyType || !partyId) {
      return NextResponse.json([]);
    }

    const validTypes = ["SUPPLIER", "CUSTOMER", "DEALER"];
    if (!validTypes.includes(partyType)) {
      return NextResponse.json([]);
    }

    const entries = await prisma.ledgerEntry.findMany({
      where: {
        shopId,
        partyType: partyType as "SUPPLIER" | "CUSTOMER" | "DEALER",
        partyId,
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json(entries);
  } catch (error) {
    console.error("LEDGER FETCH ERROR:", error);
    return NextResponse.json([], { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const shopId = await requireShopId(req);
    const body = await req.json();

    const partyType = body.partyType as string;
    const partyId = body.partyId as string;
    const debit = Number(body.debit) || 0;
    const credit = Number(body.credit) || 0;
    const description = body.description?.trim() || null;
    const accountId = body.accountId ? Number(body.accountId) : null;

    if (!partyId || !partyType) {
      return NextResponse.json(
        { error: "Party required" },
        { status: 400 }
      );
    }

    const validTypes = ["SUPPLIER", "CUSTOMER", "DEALER"];
    if (!validTypes.includes(partyType)) {
      return NextResponse.json(
        { error: "Invalid party type" },
        { status: 400 }
      );
    }

    if (debit <= 0 && credit <= 0) {
      return NextResponse.json(
        { error: "Either debit or credit must be greater than 0" },
        { status: 400 }
      );
    }

    if (debit > 0 && credit > 0) {
      return NextResponse.json(
        { error: "Enter either debit or credit, not both" },
        { status: 400 }
      );
    }

    // Supplier payment (credit) requires account for double-entry
    if (partyType === "SUPPLIER" && credit > 0) {
      if (!accountId) {
        return NextResponse.json(
          { error: "Account required for supplier payment" },
          { status: 400 }
        );
      }
      const account = await prisma.account.findFirst({
        where: { id: accountId, shopId },
      });
      if (!account) {
        return NextResponse.json(
          { error: "Account not found" },
          { status: 400 }
        );
      }
    }

    const entry = await prisma.$transaction(async (tx) => {
      const lastEntry = await tx.ledgerEntry.findFirst({
        where: { shopId, partyType: partyType as "SUPPLIER" | "CUSTOMER" | "DEALER", partyId },
        orderBy: { createdAt: "desc" },
        select: { balance: true },
      });

      const lastBalance = lastEntry?.balance ?? 0;
      const newBalance = lastBalance + debit - credit;

      const ledgerEntry = await tx.ledgerEntry.create({
        data: {
          shopId,
          partyType: partyType as "SUPPLIER" | "CUSTOMER" | "DEALER",
          partyId,
          type: "ADJUSTMENT",
          description,
          debit,
          credit,
          balance: newBalance,
          referenceId: null,
        },
      });

      // Double-entry: supplier payment → create account transaction & update balance
      if (partyType === "SUPPLIER" && credit > 0 && accountId) {
        await tx.accountTransaction.create({
          data: {
            accountId,
            type: "CREDIT",
            amount: credit,
            description: description || "Payment to Supplier",
          },
        });
        await tx.account.update({
          where: { id: accountId, shopId },
          data: { balance: { decrement: credit } },
        });
      }

      return ledgerEntry;
    });

    await prisma.auditLog.create({
      data: {
        action: "CREATE",
        tableName: "LedgerEntry",
        recordId: entry.id,
        newData: entry as unknown as object,
      },
    });

    return NextResponse.json(entry);
  } catch (error) {
    console.error("UNIVERSAL LEDGER ERROR:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
