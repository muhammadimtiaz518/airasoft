import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "50", 10)));

    const records = await prisma.stockAuditRecord.findMany({
      where: { shopId },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        staff: { select: { name: true, username: true } },
      },
    });

    return NextResponse.json(records);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Audit Records]", error);
    return NextResponse.json({ error: "Failed to fetch audit records" }, { status: 500 });
  }
}
