import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getPayloadFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const campaignId = request.nextUrl.searchParams.get("campaignId");

    const where: { campaign: { shopId: number }; campaignId?: string } = {
      campaign: { shopId },
    };
    if (campaignId) where.campaignId = campaignId;

    const winners = await prisma.luckyWinner.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: { campaign: { select: { name: true } } },
    });

    return NextResponse.json(winners);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Lucky Draw Winners GET]", error);
    return NextResponse.json({ error: "Failed to fetch winners" }, { status: 500 });
  }
}
