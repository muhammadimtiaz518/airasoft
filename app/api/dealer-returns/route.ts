import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

const IMEI_REGEX = /^[0-9]{15}$/;
const RESOLUTIONS = ["PENDING", "REPLACEMENT", "REFUND", "CREDIT_NOTE"] as const;

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const dealerId = request.nextUrl.searchParams.get("dealerId");

    const where: { shopId: number; dealerId?: number } = { shopId };
    if (dealerId) where.dealerId = Number(dealerId);

    const returns = await prisma.dealerReturn.findMany({
      where,
      orderBy: { date: "desc" },
      include: {
        dealer: { select: { id: true, name: true, shopName: true } },
        sale: { select: { id: true, invoiceNo: true } },
      },
    });
    return NextResponse.json(returns);
  } catch (error) {
    console.error("[Dealer returns GET]", error);
    return NextResponse.json(
      { error: "Failed to fetch dealer returns" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const body = await request.json();
    const dealerId = Number(body.dealerId);
    const saleId = body.saleId != null ? Number(body.saleId) : null;
    const imei = String(body.imei ?? "").trim();
    const reason = String(body.reason ?? "Defective").trim() || "Defective";
    const resolution = RESOLUTIONS.includes(String(body.resolution ?? "").toUpperCase() as (typeof RESOLUTIONS)[number])
      ? (String(body.resolution).toUpperCase() as (typeof RESOLUTIONS)[number])
      : "PENDING";

    if (!dealerId || !imei) {
      return NextResponse.json(
        { error: "dealerId and imei are required" },
        { status: 400 }
      );
    }
    if (!IMEI_REGEX.test(imei)) {
      return NextResponse.json(
        { error: "IMEI must be exactly 15 digits" },
        { status: 400 }
      );
    }

    const dealer = await prisma.customer.findFirst({
      where: { id: dealerId, shopId, type: "DEALER" },
    });
    if (!dealer) {
      return NextResponse.json({ error: "Dealer not found" }, { status: 404 });
    }

    const inventoryItem = await prisma.inventoryItem.findFirst({
      where: { shopId, imei, status: "SOLD" },
      include: { variant: true },
    });
    if (!inventoryItem) {
      return NextResponse.json(
        { error: "IMEI not found or not sold" },
        { status: 400 }
      );
    }
    if (inventoryItem.customerId !== dealerId) {
      return NextResponse.json(
        { error: "IMEI was not sold to this dealer" },
        { status: 400 }
      );
    }

    const existingReturn = await prisma.dealerReturn.findFirst({
      where: { shopId, imei },
    });
    if (existingReturn) {
      return NextResponse.json(
        { error: "This IMEI has already been returned" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const dealerReturn = await tx.dealerReturn.create({
        data: {
          shopId,
          dealerId,
          saleId,
          imei,
          reason,
          resolution,
        },
      });

      await tx.inventoryItem.update({
        where: { id: inventoryItem.id },
        data: { status: "RETURNED_FROM_DEALER" },
      });

      const saleLine = await tx.saleLine.findFirst({
        where: { inventoryId: inventoryItem.id },
      });
      if (saleLine) {
        await tx.saleLine.update({
          where: { id: saleLine.id },
          data: { isReturned: true },
        });
      }

      return dealerReturn;
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("[Dealer returns POST]", error);
    return NextResponse.json(
      { error: "Failed to process dealer return" },
      { status: 500 }
    );
  }
}
