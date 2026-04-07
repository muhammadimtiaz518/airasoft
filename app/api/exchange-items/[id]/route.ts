import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const id = Number((await params).id);
    const body = await request.json();
    const { status } = body;

    if (!["REPAIRED", "DISCARDED"].includes(String(status))) {
      return NextResponse.json(
        { error: "Status must be REPAIRED or DISCARDED" },
        { status: 400 }
      );
    }

    const item = await prisma.exchangeItem.findFirst({
      where: { id, shopId },
    });

    if (!item) {
      return NextResponse.json({ error: "Exchange item not found" }, { status: 404 });
    }

    if (item.status !== "EXCHANGE_STOCK") {
      return NextResponse.json(
        { error: `Cannot update status of ${item.status.toLowerCase()} item` },
        { status: 400 }
      );
    }

    await prisma.exchangeItem.update({
      where: { id },
      data: { status: String(status) },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Exchange Items PATCH]", error);
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}
