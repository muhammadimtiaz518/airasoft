import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(req);
    const { id } = await params;
    const periodId = parseInt(id, 10);
    if (isNaN(periodId)) {
      return NextResponse.json({ error: "Invalid period ID" }, { status: 400 });
    }

    const body = await req.json();
    const isLocked = body.isLocked;

    if (typeof isLocked !== "boolean") {
      return NextResponse.json(
        { error: "isLocked (boolean) required" },
        { status: 400 }
      );
    }

    const { count } = await prisma.accountingPeriod.updateMany({
      where: { id: periodId, shopId },
      data: { isLocked },
    });
    if (count === 0) {
      return NextResponse.json({ error: "Period not found" }, { status: 404 });
    }
    const period = await prisma.accountingPeriod.findUnique({
      where: { id: periodId },
    });

    return NextResponse.json(period);
  } catch (error) {
    console.error("ACCOUNTING PERIOD UPDATE ERROR:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
