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

    const prizes = await prisma.luckyPrize.findMany({
      where: { campaignId, campaign: { shopId } },
    });

    return NextResponse.json(prizes);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Lucky Draw Prizes GET]", error);
    return NextResponse.json(
      { error: "Failed to fetch prizes" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { campaignId, name, quantity = 1, value } = body;

    if (!campaignId || !name || value == null) {
      return NextResponse.json(
        { error: "campaignId, name, value required" },
        { status: 400 }
      );
    }

    const campaign = await prisma.luckyCampaign.findFirst({
      where: { id: campaignId, shopId },
    });
    if (!campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    const prize = await prisma.luckyPrize.create({
      data: {
        campaignId,
        name: String(name).trim(),
        quantity: Number(quantity) || 1,
        value: Number(value),
      },
    });

    return NextResponse.json(prize);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Lucky Draw Prizes POST]", error);
    return NextResponse.json(
      { error: "Failed to create prize" },
      { status: 500 }
    );
  }
}
