import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

const ACCOUNT_TYPES = ["ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"] as const;

// GET /api/chart-of-accounts - list all accounts (flat, ordered by code)
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const accounts = await prisma.chartOfAccount.findMany({
      where: { shopId },
      orderBy: { code: "asc" },
      include: {
        parent: { select: { id: true, code: true, name: true } },
      },
    });
    return NextResponse.json(accounts);
  } catch (error) {
    console.error("[ChartOfAccounts GET]", error);
    return NextResponse.json(
      { error: "Failed to fetch chart of accounts" },
      { status: 500 }
    );
  }
}

// POST /api/chart-of-accounts - create new account
export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const body = await request.json();
    const name = (body.name as string)?.trim();
    const code = (body.code as string)?.trim().toUpperCase();
    const type = (body.type as string)?.toUpperCase();
    const parentId = body.parentId ? Number(body.parentId) : null;

    if (!name || !code) {
      return NextResponse.json(
        { error: "Name and code are required" },
        { status: 400 }
      );
    }

    if (!ACCOUNT_TYPES.includes(type as (typeof ACCOUNT_TYPES)[number])) {
      return NextResponse.json(
        { error: "Invalid account type" },
        { status: 400 }
      );
    }

    if (parentId) {
      const parent = await prisma.chartOfAccount.findFirst({
        where: { id: parentId, shopId },
      });
      if (!parent) {
        return NextResponse.json(
          { error: "Parent account not found" },
          { status: 400 }
        );
      }
    }

    const account = await prisma.chartOfAccount.create({
      data: {
        shopId,
        name,
        code,
        type: type as "ASSET" | "LIABILITY" | "EQUITY" | "INCOME" | "EXPENSE",
        parentId,
      },
    });

    return NextResponse.json(account);
  } catch (error) {
    console.error("[ChartOfAccounts POST]", error);
    const prismaError = error as { code?: string };
    if (prismaError.code === "P2002") {
      return NextResponse.json(
        { error: "Account code already exists" },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Failed to create account" },
      { status: 500 }
    );
  }
}
