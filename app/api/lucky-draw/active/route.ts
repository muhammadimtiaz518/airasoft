import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);

    const settings = await prisma.systemSettings.findUnique({
      where: { shopId_key: { shopId, key: "marketing" } },
    });
    const marketing = (settings?.value as Record<string, unknown>) ?? {};
    const enabled = !!marketing.enableLuckyDraw;

    if (!enabled) {
      return NextResponse.json({ enabled: false, campaign: null });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const campaign = await prisma.luckyCampaign.findFirst({
      where: {
        shopId,
        status: "ACTIVE",
        startDate: { lte: today },
        endDate: { gte: today },
      },
      include: { prizes: true },
    });

    return NextResponse.json({ enabled: true, campaign });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Lucky Draw Active]", error);
    return NextResponse.json({ error: "Failed to fetch" }, { status: 500 });
  }
}
