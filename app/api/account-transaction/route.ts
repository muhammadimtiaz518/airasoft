import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const shopId = await requireShopId(req);
    const body = await req.json();
    const accountId = Number(body.accountId);
    const type = (body.type as string)?.toUpperCase();
    const amount = Number(body.amount) || 0;
    const description = (body.description as string)?.trim() || null;

    if (!accountId) {
      return NextResponse.json(
        { error: "Account ID required" },
        { status: 400 }
      );
    }

    const validTypes = ["DEBIT", "CREDIT"];
    if (!validTypes.includes(type)) {
      return NextResponse.json(
        { error: "Type must be DEBIT or CREDIT" },
        { status: 400 }
      );
    }

    if (amount <= 0) {
      return NextResponse.json(
        { error: "Amount must be greater than 0" },
        { status: 400 }
      );
    }

    const account = await prisma.account.findFirst({
      where: { id: accountId, shopId },
    });

    if (!account) {
      return NextResponse.json(
        { error: "Account not found" },
        { status: 404 }
      );
    }

    const delta = type === "DEBIT" ? amount : -amount;
    const newBalance = account.balance + delta;

    const [transaction] = await prisma.$transaction([
      prisma.accountTransaction.create({
        data: {
          accountId,
          type,
          amount,
          description,
        },
      }),
      prisma.account.update({
        where: { id: accountId },
        data: { balance: newBalance },
      }),
    ]);

    return NextResponse.json(transaction);
  } catch (error) {
    console.error("ACCOUNT TRANSACTION ERROR:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
