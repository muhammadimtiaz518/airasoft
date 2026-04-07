import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAccountIdByCode, COA_CODES } from "@/lib/accounting";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { isDayClosed, canUnlockClosedDay } from "@/lib/daily-closing";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    const body = await request.json();
    const { saleLineId, reason, forceReturn } = body;

    if (!saleLineId || !reason || typeof reason !== "string") {
      return NextResponse.json(
        { error: "saleLineId and reason are required" },
        { status: 400 }
      );
    }

    const isOwner = payload && ["OWNER", "SHOP_ADMIN"].includes(payload.role);

    const result = await prisma.$transaction(async (tx) => {
      const line = await tx.saleLine.findUnique({
        where: { id: Number(saleLineId) },
        include: {
          sale: true,
          inventory: true,
        },
      });

      if (!line || line.sale.shopId !== shopId) {
        throw new Error("Sale line not found");
      }
      const saleDate = new Date(line.sale.date);
      saleDate.setHours(0, 0, 0, 0);
      const closed = await isDayClosed(shopId, saleDate);
      const canUnlock = payload && canUnlockClosedDay(payload.role);
      if (closed && !canUnlock) {
        throw new Error("DAY_CLOSED");
      }
      if (line.isReturned) {
        throw new Error("This line has already been returned");
      }
      if (!line.inventoryId || !line.inventory) {
        throw new Error("Cannot return line without IMEI/inventory item");
      }

      const ldToken = await tx.luckyToken.findFirst({
        where: { invoiceId: line.saleId, status: "ACTIVE" },
      });
      if (ldToken) {
        if (!forceReturn) {
          throw new Error("This invoice is part of Lucky Draw campaign. Return not allowed.");
        }
        if (!isOwner) {
          throw new Error("Only owner can force return on Lucky Draw invoices.");
        }
        await tx.luckyToken.update({
          where: { id: ldToken.id },
          data: { status: "CANCELLED" },
        });
      }

      await tx.saleReturn.create({
        data: {
          saleLineId: line.id,
          reason: reason.trim(),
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

      const saleAmount = line.salePrice;
      const cogsAmount = line.costPrice;
      const isCash = String(line.sale.paymentMethod || "Cash").toLowerCase() === "cash";
      const debitAccountId = await getAccountIdByCode(
        isCash ? COA_CODES.CASH : COA_CODES.RECEIVABLES,
        shopId,
        tx
      );
      const salesRevenueId = await getAccountIdByCode(COA_CODES.SALES_REVENUE, shopId, tx);
      const invAccountId = await getAccountIdByCode(COA_CODES.INVENTORY, shopId, tx);
      const cogsAccountId = await getAccountIdByCode(COA_CODES.COGS, shopId, tx);

      await tx.journalEntry.create({
        data: {
          shopId,
          reference: `Return - Sale ${line.sale.invoiceNo} Line ${line.id}`,
          date: new Date(),
          memo: `Return: ${reason.trim()}`,
          lines: {
            create: [
              { accountId: salesRevenueId, debit: saleAmount, credit: 0 },
              { accountId: debitAccountId, debit: 0, credit: saleAmount },
            ],
          },
        },
      });

      await tx.journalEntry.create({
        data: {
          shopId,
          reference: `COGS Reversal - Return Sale ${line.sale.invoiceNo}`,
          date: new Date(),
          memo: `COGS reversal for return`,
          lines: {
            create: [
              { accountId: invAccountId, debit: cogsAmount, credit: 0 },
              { accountId: cogsAccountId, debit: 0, credit: cogsAmount },
            ],
          },
        },
      });

      const newTotal = line.sale.totalAmount - saleAmount;
      const newDue = Math.max(0, newTotal - line.sale.paidAmount);
      await tx.sale.update({
        where: { id: line.saleId, shopId },
        data: {
          totalAmount: newTotal,
          dueAmount: newDue,
        },
      });

      return { success: true, saleLineId: line.id };
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof Error && error.message === "DAY_CLOSED") {
      return NextResponse.json(
        { error: "This day is closed. Only admin can edit invoices for closed days." },
        { status: 403 }
      );
    }
    console.error("[Sales Return POST]", error);
    const msg = error instanceof Error ? error.message : "Failed to process return";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
