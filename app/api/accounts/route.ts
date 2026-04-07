import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const accounts = await prisma.account.findMany({
      where: { shopId },
      orderBy: { createdAt: "asc" },
      include: {
        transactions: {
          orderBy: { createdAt: "desc" },
          take: 50,
        },
      },
    });
    return NextResponse.json(accounts);
  } catch (error) {
    console.error("ACCOUNTS FETCH ERROR:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const shopId = await requireShopId(req);
    const body = await req.json();
    const name = (body.name as string)?.trim();
    const type = (body.type as string)?.toUpperCase();

    if (!name) {
      return NextResponse.json(
        { error: "Account name required" },
        { status: 400 }
      );
    }

    const validTypes = ["CASH", "BANK"];
    if (!validTypes.includes(type)) {
      return NextResponse.json(
        { error: "Type must be CASH or BANK" },
        { status: 400 }
      );
    }

    const account = await prisma.account.create({
      data: {
        shopId,
        name,
        type,
        balance: 0,
      },
    });

    return NextResponse.json(account);
  } catch (error) {
    console.error("ACCOUNT CREATE ERROR:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
