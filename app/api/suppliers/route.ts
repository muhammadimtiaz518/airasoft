import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

// GET /api/suppliers - list all suppliers with balance
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const suppliers = await prisma.supplier.findMany({
      where: { shopId },
      orderBy: { name: "asc" },
      select: { id: true, name: true, phone: true, address: true },
    });

    const withBalance = await Promise.all(
      suppliers.map(async (s) => {
        const last = await prisma.ledgerEntry.findFirst({
          where: { shopId, partyType: "SUPPLIER", partyId: s.id },
          orderBy: { createdAt: "desc" },
          select: { balance: true },
        });
        return { ...s, balance: last?.balance ?? 0 };
      })
    );

    return NextResponse.json(withBalance);
  } catch (error) {
    console.error("[Suppliers GET]", error);
    return NextResponse.json(
      { error: "Failed to fetch suppliers" },
      { status: 500 }
    );
  }
}

// POST /api/suppliers - create supplier with optional opening balance
export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const body = await request.json();
    const name = (body.name as string)?.trim();
    const phone = (body.phone as string)?.trim() || null;
    const address = (body.address as string)?.trim() || null;
    const openingBalance = Number(body.openingBalance) || 0;
    const openingBalanceType = body.openingBalanceType as "debit" | "credit" | undefined;
    // debit = supplier owes us, credit = we owe supplier

    if (!name) {
      return NextResponse.json(
        { error: "Name is required" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const supplier = await tx.supplier.create({
        data: { shopId, name, phone, address },
      });

      if (openingBalance > 0) {
        const debit = openingBalanceType === "credit" ? 0 : openingBalance;
        const credit = openingBalanceType === "credit" ? openingBalance : 0;
        const balance = debit - credit;

        await tx.ledgerEntry.create({
          data: {
            shopId,
            partyType: "SUPPLIER",
            partyId: supplier.id,
            type: "ADJUSTMENT",
            description: "Opening Balance",
            debit,
            credit,
            balance,
          },
        });
      }

      return supplier;
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("[Suppliers POST]", error);
    return NextResponse.json(
      { error: "Failed to create supplier" },
      { status: 500 }
    );
  }
}
