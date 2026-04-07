import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAccountIdByCode, COA_CODES } from "@/lib/accounting";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { isDayClosed, canUnlockClosedDay } from "@/lib/daily-closing";

export const dynamic = "force-dynamic";

const IMEI_REGEX = /^[0-9]{15}$/;

export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const body = await request.json();
    const { saleLineId, newImei, reason = "Exchange" } = body;

    if (!saleLineId || !newImei) {
      return NextResponse.json(
        { error: "saleLineId and newImei are required" },
        { status: 400 }
      );
    }
    if (!IMEI_REGEX.test(String(newImei).trim())) {
      return NextResponse.json(
        { error: "IMEI must be exactly 15 digits." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const line = await tx.saleLine.findUnique({
        where: { id: Number(saleLineId) },
        include: {
          sale: { include: { customer: true } },
          variant: { include: { product: true } },
          inventory: true,
        },
      });

      if (!line || line.sale.shopId !== shopId) {
        throw new Error("Sale line not found");
      }
      const saleDate = new Date(line.sale.date);
      saleDate.setHours(0, 0, 0, 0);
      const closed = await isDayClosed(shopId, saleDate);
      const payload = await getPayloadFromRequest(request);
      if (closed && !(payload && canUnlockClosedDay(payload.role))) {
        throw new Error("DAY_CLOSED");
      }
      if (line.isReturned) {
        throw new Error("This line has already been returned");
      }
      if (!line.inventoryId || !line.inventory) {
        throw new Error("Cannot exchange line without IMEI/inventory item");
      }

      const ldToken = await tx.luckyToken.findFirst({
        where: { invoiceId: line.saleId, status: "ACTIVE" },
      });
      if (ldToken) {
        throw new Error("This invoice is part of Lucky Draw campaign. Exchange not allowed.");
      }

      const newImeiStr = String(newImei).trim();
      const newItem = await tx.inventoryItem.findFirst({
        where: { imei: newImeiStr, status: "IN_STOCK", shopId },
        include: { variant: true },
      });

      if (!newItem) {
        throw new Error("New IMEI not available in stock");
      }
      if (newItem.variantId !== line.variantId) {
        throw new Error("New IMEI does not belong to the same variant");
      }

      await tx.saleReturn.create({
        data: {
          saleLineId: line.id,
          reason: String(reason).trim() || "Exchange",
        },
      });

      await tx.saleLine.update({
        where: { id: line.id },
        data: { isReturned: true },
      });

      await tx.inventoryItem.update({
        where: { id: line.inventoryId },
        data: {
          status: "IN_STOCK",
          soldAt: null,
          customerId: null,
        },
      });

      const newSalePrice = line.salePrice;
      const newCostPrice = newItem.purchasePrice;

      const newLine = await tx.saleLine.create({
        data: {
          saleId: line.saleId,
          variantId: line.variantId,
          inventoryId: newItem.id,
          salePrice: newSalePrice,
          costPrice: newCostPrice,
        },
      });

      await tx.inventoryItem.update({
        where: { id: newItem.id },
        data: {
          status: "SOLD",
          soldAt: new Date(),
          customerId: line.sale.customerId,
        },
      });

      const invAccountId = await getAccountIdByCode(COA_CODES.INVENTORY, shopId, tx);
      const cogsAccountId = await getAccountIdByCode(COA_CODES.COGS, shopId, tx);

      await tx.journalEntry.create({
        data: {
          shopId,
          reference: `Return COGS - Sale ${line.sale.invoiceNo} (exchange)`,
          date: new Date(),
          memo: "COGS reversal for returned item",
          lines: {
            create: [
              { accountId: invAccountId, debit: line.costPrice, credit: 0 },
              { accountId: cogsAccountId, debit: 0, credit: line.costPrice },
            ],
          },
        },
      });

      await tx.journalEntry.create({
        data: {
          shopId,
          reference: `Exchange COGS - Sale ${line.sale.invoiceNo}`,
          date: new Date(),
          memo: "COGS for exchanged item",
          lines: {
            create: [
              { accountId: cogsAccountId, debit: newCostPrice, credit: 0 },
              { accountId: invAccountId, debit: 0, credit: newCostPrice },
            ],
          },
        },
      });

      return {
        success: true,
        oldSaleLineId: line.id,
        newSaleLineId: newLine.id,
        newImei: newImeiStr,
      };
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Error && error.message === "DAY_CLOSED") {
      return NextResponse.json(
        { error: "This day is closed. Only admin can edit invoices for closed days." },
        { status: 403 }
      );
    }
    console.error("[Sales Exchange POST]", error);
    const msg = error instanceof Error ? error.message : "Failed to process exchange";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
