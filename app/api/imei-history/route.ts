import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const imei = searchParams.get("imei")?.trim();

    if (!imei) {
      return NextResponse.json({ error: "imei is required" }, { status: 400 });
    }

    const history = await prisma.iMEIHistory.findMany({
      where: { imei, shopId },
      orderBy: { date: "desc" },
      take: 50,
    });

    return NextResponse.json(history);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[IMEI history GET]", error);
    return NextResponse.json({ error: "Failed to fetch IMEI history" }, { status: 500 });
  }
}
