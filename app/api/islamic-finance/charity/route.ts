import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { requireOwnerOrManager } from "@/lib/staff-security";

export const dynamic = "force-dynamic";

const CATEGORIES = ["Sadaqah", "Zakat", "Donation", "Community Help", "Masjid Donation"];

/**
 * GET /api/islamic-finance/charity
 * List charity transactions. Owner/Manager.
 */
export async function GET(request: NextRequest) {
  try {
    await requireOwnerOrManager(request);
    const shopId = await requireShopId(request);

    const { searchParams } = new URL(request.url);
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const category = searchParams.get("category");

    const where: { shopId: number; date?: { gte?: Date; lte?: Date }; category?: string } = { shopId };
    if (from) where.date = { ...where.date, gte: new Date(from) };
    if (to) where.date = { ...where.date, lte: new Date(to) };
    if (category && CATEGORIES.includes(category)) where.category = category;

    const transactions = await prisma.charityTransaction.findMany({
      where,
      orderBy: { date: "desc" },
      take: 200,
    });

    return NextResponse.json(transactions);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN_KHATA" || msg === "FORBIDDEN_OWNER_ONLY") {
      return NextResponse.json({ error: "Access required" }, { status: 403 });
    }
    console.error("[Charity GET]", error);
    return NextResponse.json({ error: "Failed to fetch charity" }, { status: 500 });
  }
}

/**
 * POST /api/islamic-finance/charity
 * Record charity transaction. Owner/Manager.
 */
export async function POST(request: NextRequest) {
  try {
    await requireOwnerOrManager(request);
    const shopId = await requireShopId(request);

    const body = await request.json();
    const { amount, date, category, notes } = body;

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: "Valid amount required" }, { status: 400 });
    }
    const cat = category && CATEGORIES.includes(String(category)) ? String(category) : "Sadaqah";

    const tx = await prisma.charityTransaction.create({
      data: {
        shopId,
        amount: Number(amount),
        date: date ? new Date(String(date)) : new Date(),
        category: cat,
        notes: notes ? String(notes).trim() : null,
      },
    });

    return NextResponse.json(tx);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN_KHATA" || msg === "FORBIDDEN_OWNER_ONLY") {
      return NextResponse.json({ error: "Access required" }, { status: 403 });
    }
    console.error("[Charity POST]", error);
    return NextResponse.json({ error: "Failed to record charity" }, { status: 500 });
  }
}
