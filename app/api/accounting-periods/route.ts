import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const periods = await prisma.accountingPeriod.findMany({
      where: { shopId },
      orderBy: { startDate: "asc" },
    });
    return NextResponse.json(periods);
  } catch (error) {
    console.error("ACCOUNTING PERIODS FETCH ERROR:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const shopId = await requireShopId(req);
    const body = await req.json();
    const startDate = body.startDate ? new Date(body.startDate) : null;
    const endDate = body.endDate ? new Date(body.endDate) : null;

    if (!startDate || !endDate || isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return NextResponse.json(
        { error: "Valid startDate and endDate required" },
        { status: 400 }
      );
    }

    if (startDate > endDate) {
      return NextResponse.json(
        { error: "startDate must be before endDate" },
        { status: 400 }
      );
    }

    const period = await prisma.accountingPeriod.create({
      data: {
        shopId,
        startDate,
        endDate,
        isLocked: false,
      },
    });

    return NextResponse.json(period);
  } catch (error) {
    console.error("ACCOUNTING PERIOD CREATE ERROR:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
