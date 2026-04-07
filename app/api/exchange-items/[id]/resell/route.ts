import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const id = Number((await params).id);
    const body = await request.json();
    const { customerId, salePrice } = body;

    if (!customerId || salePrice == null) {
      return NextResponse.json(
        { error: "customerId and salePrice are required" },
        { status: 400 }
      );
    }

    const price = Number(salePrice) || 0;
    if (price <= 0) {
      return NextResponse.json({ error: "Sale price must be positive" }, { status: 400 });
    }

    const item = await prisma.exchangeItem.findFirst({
      where: { id, shopId },
      include: { sale: true },
    });

    if (!item) {
      return NextResponse.json({ error: "Exchange item not found" }, { status: 404 });
    }

    if (item.status !== "EXCHANGE_STOCK") {
      return NextResponse.json(
        { error: `Item is already ${item.status.toLowerCase()}` },
        { status: 400 }
      );
    }

    const customer = await prisma.customer.findFirst({
      where: { id: Number(customerId), shopId },
    });
    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 400 });
    }

    const invoiceNo = `EX-${Date.now().toString(36).toUpperCase().slice(-6)}`;

    const exchangeVariant = await prisma.productVariant.findFirst({
      where: { product: { shopId, name: "Exchange Resale" } },
    });
    if (!exchangeVariant) {
      return NextResponse.json(
        { error: "Exchange Resale product not found. Run db:seed." },
        { status: 500 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const sale = await tx.sale.create({
        data: {
          shopId,
          invoiceNo,
          customerId: Number(customerId),
          date: new Date(),
          totalAmount: price,
          paidAmount: price,
          dueAmount: 0,
          paymentMethod: "Cash",
        },
      });

      await tx.saleLine.create({
        data: {
          saleId: sale.id,
          variantId: exchangeVariant.id,
          inventoryId: null,
          salePrice: price,
          costPrice: item.value,
        },
      });

      await tx.exchangeItem.update({
        where: { id },
        data: { status: "RESOLD" },
      });

      return tx.sale.findUnique({
        where: { id: sale.id },
        include: {
          customer: true,
          lines: true,
        },
      });
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("[Exchange Resell]", error);
    return NextResponse.json({ error: "Failed to resell" }, { status: 500 });
  }
}
