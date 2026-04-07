import { NextRequest, NextResponse } from "next/server";
import { requireShopId } from "@/lib/shop-context";
import { prisma } from "@/lib/prisma";
import { getShopPushControl } from "@/lib/shop-push-control";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const sinceIdRaw = new URL(request.url).searchParams.get("sinceId");
    const sinceId = sinceIdRaw ? Number(sinceIdRaw) : 0;

    const controls = await getShopPushControl(shopId);
    const notifications = await prisma.shopNotification.findMany({
      where: {
        shopId,
        ...(sinceId > 0 ? { id: { gt: sinceId } } : {}),
      },
      orderBy: { id: "desc" },
      take: sinceId > 0 ? 20 : 50,
      select: {
        id: true,
        type: true,
        title: true,
        message: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      controls,
      notifications: notifications.reverse(),
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Shop Push Control GET]", error);
    return NextResponse.json({ error: "Failed to fetch push control data" }, { status: 500 });
  }
}
