import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireOwner } from "@/lib/staff-security";
import { logActivity } from "@/lib/activity-logger";
import { isDayClosed, canUnlockClosedDay } from "@/lib/daily-closing";
import { isStaff } from "@/lib/staff-mode";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const id = Number((await params).id);
    if (!Number.isInteger(id) || id < 1) {
      return NextResponse.json({ error: "Invalid sale id" }, { status: 400 });
    }

    const strictPayload = await getPayloadFromRequest(request);
    if (strictPayload && isStaff(strictPayload.role)) {
      return NextResponse.json(
        { error: `Use GET /api/sales/history/${id}` },
        { status: 403 }
      );
    }

    const sale = await prisma.sale.findFirst({
      where: { id, shopId },
      include: {
        shop: { select: { id: true, name: true, city: true } },
        customer: { select: { id: true, name: true, phone: true, whatsapp: true, type: true } },
        exchangeItem: true,
        lines: {
          include: {
            variant: {
              include: { product: { select: { name: true } } },
            },
            inventory: { select: { imei: true } },
          },
        },
      },
    });

    if (!sale) {
      return NextResponse.json({ error: "Sale not found" }, { status: 404 });
    }

    const luckyDrawToken = await prisma.luckyToken.findFirst({
      where: { invoiceId: id },
      select: { id: true, tokenNumber: true, status: true, campaign: { select: { name: true, endDate: true } } },
    });

    const saleDate = new Date(sale.date);
    saleDate.setHours(0, 0, 0, 0);
    const dayClosed = await isDayClosed(shopId, saleDate);

    return NextResponse.json({
      ...sale,
      dayClosed,
      luckyDrawToken: luckyDrawToken
        ? {
            tokenNumber: luckyDrawToken.tokenNumber,
            status: luckyDrawToken.status,
            campaignName: luckyDrawToken.campaign.name,
            drawDate: luckyDrawToken.campaign.endDate,
          }
        : null,
    });
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Sales GET id]", error);
    return NextResponse.json({ error: "Failed to fetch sale" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await requireOwner(request);
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    const { blockIfDemoWrites } = await import("@/lib/demo-shop-restrictions");
    const demoBlock = await blockIfDemoWrites(shopId, payload);
    if (demoBlock) return demoBlock;

    const id = Number((await params).id);
    if (!id) {
      return NextResponse.json({ error: "Invalid sale id" }, { status: 400 });
    }

    const sale = await prisma.sale.findFirst({
      where: { id, shopId },
      include: { lines: { include: { inventory: true } } },
    });
    if (!sale) {
      return NextResponse.json({ error: "Sale not found" }, { status: 404 });
    }

    const saleDate = new Date(sale.date);
    saleDate.setHours(0, 0, 0, 0);
    const closed = await isDayClosed(shopId, saleDate);
    if (closed && !canUnlockClosedDay(payload?.role)) {
      return NextResponse.json(
        { error: "This day is closed. Only admin can edit or delete invoices for closed days." },
        { status: 403 }
      );
    }

    const ldToken = await prisma.luckyToken.findFirst({
      where: { invoiceId: id, status: "ACTIVE" },
    });
    if (ldToken) {
      return NextResponse.json(
        { error: "This invoice is part of Lucky Draw campaign. Return not allowed. Use Owner Override to force return first, then delete." },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.luckyToken.deleteMany({ where: { invoiceId: id } });
      for (const line of sale.lines) {
        if (line.inventoryId && line.inventory) {
          await tx.inventoryItem.update({
            where: { id: line.inventoryId },
            data: { status: "IN_STOCK", soldAt: null, salePrice: null, profit: null, customerId: null },
          });
        }
      }
      await tx.saleLine.deleteMany({ where: { saleId: id } });
      await tx.exchangeItem.deleteMany({ where: { saleId: id } });
      await tx.sale.delete({ where: { id } });
    });

    logActivity({
      userId,
      shopId,
      action: "DELETE_INVOICE",
      module: "Sales",
      details: `Invoice ${sale.invoiceNo} deleted`,
    }).catch(() => {});

    return NextResponse.json({ success: true });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((error as Error).message === "FORBIDDEN_OWNER_ONLY") {
      return NextResponse.json(
        { error: "Only owners can delete invoices." },
        { status: 403 }
      );
    }
    console.error("[Sales DELETE id]", error);
    return NextResponse.json({ error: "Failed to delete sale" }, { status: 500 });
  }
}
