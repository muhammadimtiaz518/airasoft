import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { recordIMEIHistory } from "@/lib/imei-history";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const id = Number((await params).id);
    const body = await request.json();
    const salePrice = Number(body.salePrice ?? body.sale_price ?? 0);
    const saleId = body.saleId ?? body.sale_id;

    if (!id) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    if (salePrice <= 0) {
      return NextResponse.json(
        { error: "salePrice must be greater than 0" },
        { status: 400 }
      );
    }

    const phone = await prisma.usedPhone.findFirst({
      where: { id, shopId },
    });

    if (!phone) {
      return NextResponse.json({ error: "Used phone not found" }, { status: 404 });
    }

    if (phone.status === "SOLD") {
      return NextResponse.json(
        { error: "Phone is already sold" },
        { status: 400 }
      );
    }

    if (phone.status !== "READY_FOR_SALE" && phone.status !== "TESTED") {
      return NextResponse.json(
        { error: "Phone must be Ready for Sale before selling. Complete testing first." },
        { status: 400 }
      );
    }

    const profit = salePrice - phone.purchasePrice;

    const updated = await prisma.usedPhone.update({
      where: { id },
      data: {
        status: "SOLD",
        soldAt: new Date(),
        salePrice,
        profit,
        saleId: saleId != null ? Number(saleId) : null,
      },
      include: {
        seller: { select: { id: true, name: true } },
      },
    });

    await recordIMEIHistory(prisma, {
      imei: phone.imei1,
      event: "SOLD",
      referenceType: "SALE",
      referenceId: saleId != null ? String(saleId) : String(id),
      shopId,
    });

    return NextResponse.json({
      ...updated,
      profit,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Used phone sell]", error);
    return NextResponse.json(
      { error: "Failed to record sale" },
      { status: 500 }
    );
  }
}
