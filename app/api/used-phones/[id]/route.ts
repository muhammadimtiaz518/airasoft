import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const id = Number((await params).id);

    if (!id) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const phone = await prisma.usedPhone.findFirst({
      where: { id, shopId },
      include: {
        seller: true,
        customer: { select: { id: true, name: true, phone: true } },
      },
    });

    if (!phone) {
      return NextResponse.json({ error: "Used phone not found" }, { status: 404 });
    }

    return NextResponse.json(phone);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Used phone GET]", error);
    return NextResponse.json(
      { error: "Failed to fetch used phone" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const id = Number((await params).id);
    const body = await request.json();

    if (!id) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const existing = await prisma.usedPhone.findFirst({
      where: { id, shopId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Used phone not found" }, { status: 404 });
    }

    const updateData: Record<string, unknown> = {};
    const allowed = [
      "brand",
      "model",
      "storage",
      "color",
      "imei2",
      "batteryHealth",
      "condition",
      "expectedSalePrice",
      "status",
      "notes",
    ];
    for (const key of allowed) {
      if (body[key] !== undefined) {
        updateData[key] = body[key];
      }
    }

    const phone = await prisma.usedPhone.update({
      where: { id },
      data: updateData,
      include: {
        seller: { select: { id: true, name: true, phone: true, cnic: true } },
      },
    });

    return NextResponse.json(phone);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Used phone PATCH]", error);
    return NextResponse.json(
      { error: "Failed to update used phone" },
      { status: 500 }
    );
  }
}
