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
    const campaigns = await prisma.luckyCampaign.findMany({
      where: { shopId },
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { tokens: true, winners: true } },
        prizes: true,
      },
    });
    return NextResponse.json(campaigns);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Lucky Draw Campaigns GET]", error);
    return NextResponse.json({ error: "Failed to fetch campaigns" }, { status: 500 });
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
    const {
      name,
      startDate,
      endDate,
      prizeValue,
      minimumInvoiceAmount,
      eligibleProducts = [],
      estimatedSales = 100,
      drawType = "BALL_MACHINE",
    } = body;
    if (!name || !startDate || !endDate || prizeValue == null || minimumInvoiceAmount == null) {
      return NextResponse.json(
        { error: "name, startDate, endDate, prizeValue, minimumInvoiceAmount required" },
        { status: 400 }
      );
    }
    const fundPerSale =
      Number(estimatedSales) > 0
        ? Number(prizeValue) / Number(estimatedSales)
        : Number(prizeValue) / 100;
    const validDrawType = ["BALL_MACHINE", "LUCKY_WHEEL"].includes(String(drawType)) ? String(drawType) : "BALL_MACHINE";
    const campaign = await prisma.luckyCampaign.create({
      data: {
        shopId,
        name: String(name).trim(),
        startDate: new Date(String(startDate)),
        endDate: new Date(String(endDate)),
        prizeValue: Number(prizeValue),
        minimumInvoiceAmount: Number(minimumInvoiceAmount),
        eligibleProducts: Array.isArray(eligibleProducts) ? eligibleProducts : [],
        fundPerSale,
        drawType: validDrawType,
        status: "DRAFT",
      },
    });
    return NextResponse.json(campaign);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Lucky Draw Campaigns POST]", error);
    return NextResponse.json({ error: "Failed to create campaign" }, { status: 500 });
  }
}
