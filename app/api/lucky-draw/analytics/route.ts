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
    if (!campaignId) {
      return NextResponse.json({ error: "campaignId required" }, { status: 400 });
    }

    const campaign = await prisma.luckyCampaign.findFirst({
      where: { id: campaignId, shopId },
      include: { prizes: true },
    });
    if (!campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    const [tokens, winners] = await Promise.all([
      prisma.luckyToken.findMany({
        where: { campaignId },
        select: { amount: true, customerPhone: true },
      }),
      prisma.luckyWinner.findMany({
        where: { campaignId },
      }),
    ]);

    const totalSales = tokens.reduce((s, t) => s + t.amount, 0);
    const luckyFundCollected = tokens.length * campaign.fundPerSale;
    const tokensGenerated = tokens.length;
    const participants = new Set(tokens.map((t) => t.customerPhone)).size;

    return NextResponse.json({
      totalSales,
      luckyFundCollected,
      tokensGenerated,
      participants,
      prizeValue: campaign.prizeValue,
      fundPerSale: campaign.fundPerSale,
      winnersCount: winners.length,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Lucky Draw Analytics]", error);
    return NextResponse.json(
      { error: "Failed to fetch analytics" },
      { status: 500 }
    );
  }
}
