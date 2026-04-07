import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit")) || 30));

    const reports = await prisma.dailyClosingReport.findMany({
      where: { shopId },
      orderBy: { closingDate: "desc" },
      take: limit,
    });

    return NextResponse.json(reports);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Daily Closing Reports]", error);
    return NextResponse.json(
      { error: "Failed to fetch daily closing reports" },
      { status: 500 }
    );
  }
}
