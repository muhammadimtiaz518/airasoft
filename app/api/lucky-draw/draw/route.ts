import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getPayloadFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * POST /api/lucky-draw/draw
 * Select a random winner from the token pool. Removes token from pool.
 */
export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { campaignId, prizeName } = body;

    if (!campaignId || !prizeName) {
      return NextResponse.json(
        { error: "campaignId and prizeName required" },
        { status: 400 }
      );
    }

    const campaign = await prisma.luckyCampaign.findFirst({
      where: { id: campaignId, shopId },
      include: { prizes: true },
    });
    if (!campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    const tokens = await prisma.luckyToken.findMany({
      where: { campaignId, status: "ACTIVE" },
      orderBy: { createdAt: "asc" },
    });

    const winnerIds = await prisma.luckyWinner.findMany({
      where: { campaignId },
      select: { tokenNumber: true },
    });
    const winnerTokenSet = new Set(winnerIds.map((w) => w.tokenNumber));

    const eligibleTokens = tokens.filter((t) => !winnerTokenSet.has(t.tokenNumber));
    if (eligibleTokens.length === 0) {
      return NextResponse.json(
        { error: "No eligible tokens left for draw" },
        { status: 400 }
      );
    }

    const winnerToken =
      eligibleTokens[Math.floor(Math.random() * eligibleTokens.length)];

    const winner = await prisma.$transaction(async (tx) => {
      await (tx as typeof prisma).luckyToken.update({
        where: { id: winnerToken.id },
        data: { status: "WON" },
      });
      const w = await (tx as typeof prisma).luckyWinner.create({
        data: {
          campaignId,
          tokenNumber: winnerToken.tokenNumber,
          customerName: winnerToken.customerName,
          customerPhone: winnerToken.customerPhone,
          prizeName,
        },
      });
      return w;
    });

    return NextResponse.json({
      success: true,
      winner: {
        tokenNumber: winner.tokenNumber,
        customerName: winner.customerName,
        customerPhone: winner.customerPhone,
        prizeName: winner.prizeName,
      },
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Lucky Draw POST]", error);
    return NextResponse.json(
      { error: "Failed to run draw" },
      { status: 500 }
    );
  }
}
