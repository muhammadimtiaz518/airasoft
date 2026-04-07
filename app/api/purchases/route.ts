import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAccountIdByCode, ensureDefaultChartOfAccounts, COA_CODES } from "@/lib/accounting";
import { requireShopId } from "@/lib/shop-context";
import { createLedgerEntry } from "@/lib/ledger-engine";
import { requireOwner } from "@/lib/staff-security";
import { isImeiBlacklisted } from "@/lib/security";
import { logActivity } from "@/lib/activity-logger";

export const dynamic = "force-dynamic";

type ProductLineInput = {
  id: string;
  variantId: number;
  purchasePrice: number;
  quantity: number;
  imeis: string[];
  condition: string;
  warrantyDays: number;
  boxStatus: boolean;
};

export async function POST(request: NextRequest) {
  try {
    const { userId } = await requireOwner(request);
    const shopId = await requireShopId(request);
    const body = await request.json();
    const {
      supplierId,
      invoiceNumber,
      date,
      productLines,
      paidAmount = 0,
      paymentMethod = "Cash",
    } = body;

    if (!supplierId || !invoiceNumber || !date || !Array.isArray(productLines) || productLines.length === 0) {
      return NextResponse.json(
        { error: "supplierId, invoiceNumber, date, and productLines are required" },
        { status: 400 }
      );
    }

    const supplier = await prisma.supplier.findFirst({
      where: { id: String(supplierId), shopId },
    });
    if (!supplier) {
      return NextResponse.json({ error: "Supplier not found" }, { status: 404 });
    }

    const totalAmount = productLines.reduce(
      (sum: number, pl: ProductLineInput) =>
        sum + (Number(pl.purchasePrice) || 0) * (Number(pl.quantity) || 0),
      0
    );

    // Collect all IMEIs and validate (must be 15 digits)
    const allImeis: string[] = [];
    for (const pl of productLines as ProductLineInput[]) {
      const imeis = Array.isArray(pl.imeis) ? pl.imeis.map((s) => String(s).trim()).filter(Boolean) : [];
      for (const imei of imeis) {
        if (imei.length !== 15 || !/^[0-9]+$/.test(imei)) {
          return NextResponse.json({ error: "IMEI must be exactly 15 digits." }, { status: 400 });
        }
        allImeis.push(imei);
      }
    }
    if (allImeis.length > 0) {
      const seen = new Set<string>();
      for (const imei of allImeis) {
        if (seen.has(imei)) {
          return NextResponse.json(
            { error: `Duplicate IMEI in this purchase: ${imei}` },
            { status: 400 }
          );
        }
        seen.add(imei);
      }
      const existing = await prisma.iMEI.findMany({
        where: { imei: { in: allImeis } },
        select: { imei: true },
      });
      if (existing.length > 0) {
        return NextResponse.json(
          { error: "Duplicate IMEI detected." },
          { status: 400 }
        );
      }
      for (const imei of allImeis) {
        if (await isImeiBlacklisted(prisma, imei, shopId)) {
          return NextResponse.json(
            { error: `IMEI ${imei} is blacklisted and cannot be added` },
            { status: 400 }
          );
        }
      }
    }

    await ensureDefaultChartOfAccounts(shopId);

    const result = await prisma.$transaction(async (tx) => {
      const purchaseItemData: {
        variantId: number;
        purchasePrice: number;
        quantity: number;
        condition: string;
        warrantyDays: number;
        boxStatus: boolean;
        imeis: string[];
        trackIMEI: boolean;
      }[] = [];

      for (const pl of productLines as ProductLineInput[]) {
        const variantId = Number(pl.variantId);
        const purchasePrice = Number(pl.purchasePrice) || 0;
        const quantity = Number(pl.quantity) || 0;
        const imeis = Array.isArray(pl.imeis) ? pl.imeis.map((s) => String(s).trim()).filter(Boolean) : [];
        const condition = pl.condition ?? "New";
        const warrantyDays = Number(pl.warrantyDays) || 0;
        const boxStatus = Boolean(pl.boxStatus);

        if (!variantId || purchasePrice <= 0 || quantity <= 0) {
          throw new Error(`Invalid product line: variantId required`);
        }

        const variant = await tx.productVariant.findUnique({
          where: { id: variantId },
          include: { product: true },
        });
        if (!variant) {
          throw new Error(`Variant ${variantId} not found`);
        }

        const trackIMEI = variant.product.trackIMEI;
        const validImeis = imeis.filter((i) => i.length === 15);
        if (trackIMEI && validImeis.length !== quantity) {
          throw new Error(
            `IMEI count must equal quantity. Product "${variant.product.name}" (${variant.sku}): expected ${quantity} IMEI(s), got ${validImeis.length}.`
          );
        }

        purchaseItemData.push({
          variantId,
          purchasePrice,
          quantity,
          condition,
          warrantyDays,
          boxStatus,
          imeis: validImeis,
          trackIMEI,
        });
      }

      const purchase = await tx.purchase.create({
        data: {
          shopId,
          supplierId,
          invoiceNumber,
          date: String(date),
          status: "SAVED",
          totalAmount,
          paidAmount: Number(paidAmount) || 0,
          dueAmount: Math.max(0, totalAmount - (Number(paidAmount) || 0)),
          paymentMethod: String(paymentMethod || "Cash"),
        },
      });

      for (const item of purchaseItemData) {
        const purchaseItem = await tx.purchaseItem.create({
          data: {
            purchaseId: purchase.id,
            variantId: item.variantId,
            purchasePrice: item.purchasePrice,
            quantity: item.quantity,
            condition: item.condition,
            warrantyDays: item.warrantyDays,
            boxStatus: item.boxStatus,
          },
        });

        for (const imei of item.imeis) {
          if (imei.length === 15) {
            await tx.iMEI.create({
              data: {
                purchaseItemId: purchaseItem.id,
                imei,
              },
            });
          }
        }

        if (item.trackIMEI) {
          const warrantyMonths = item.warrantyDays > 0 ? Math.ceil(item.warrantyDays / 30) : null;
          for (const imei of item.imeis) {
            if (imei.length === 15) {
              await tx.inventoryItem.create({
                data: {
                  shopId,
                  variantId: item.variantId,
                  imei,
                  purchasePrice: item.purchasePrice,
                  status: "IN_STOCK",
                  warrantyMonths,
                },
              });
            }
          }
        } else {
          for (let i = 0; i < item.quantity; i++) {
            await tx.inventoryItem.create({
              data: {
                shopId,
                variantId: item.variantId,
                imei: null,
                purchasePrice: item.purchasePrice,
                status: "IN_STOCK",
              },
            });
          }
        }
      }

      const invAccountId = await getAccountIdByCode(COA_CODES.INVENTORY, shopId, tx);
      const paymentMethodKey = String(paymentMethod || "Cash").toLowerCase();
      const creditAccountId =
        paymentMethodKey === "cash"
          ? await getAccountIdByCode(COA_CODES.CASH, shopId, tx)
          : paymentMethodKey === "bank"
          ? await getAccountIdByCode(COA_CODES.BANK, shopId, tx)
          : await getAccountIdByCode(COA_CODES.ACCOUNTS_PAYABLE, shopId, tx);

      await tx.journalEntry.create({
        data: {
          shopId,
          reference: `Purchase ${invoiceNumber}`,
          date: new Date(String(date)),
          memo: `Inventory purchase - Invoice ${invoiceNumber}`,
          lines: {
            create: [
              { accountId: invAccountId, debit: totalAmount, credit: 0 },
              { accountId: creditAccountId, debit: 0, credit: totalAmount },
            ],
          },
        },
      });

      const paid = Number(paidAmount) || 0;
      const lastEntry = await tx.ledgerEntry.findFirst({
        where: { shopId, partyType: "SUPPLIER", partyId: supplierId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { balance: true },
      });

      let runningBalance = lastEntry?.balance ?? 0;

      runningBalance += totalAmount;
      await tx.ledgerEntry.create({
        data: {
          shopId,
          partyType: "SUPPLIER",
          partyId: supplierId,
          type: "PURCHASE",
          description: `Purchase Invoice ${invoiceNumber}`,
          debit: totalAmount,
          credit: 0,
          balance: runningBalance,
          referenceId: purchase.id,
        },
      });

      if (paid > 0) {
        runningBalance -= paid;
        await tx.ledgerEntry.create({
          data: {
            shopId,
            partyType: "SUPPLIER",
            partyId: supplierId,
            type: "PAYMENT",
            description: `Payment for Invoice ${invoiceNumber}`,
            debit: 0,
            credit: paid,
            balance: runningBalance,
            referenceId: purchase.id,
          },
        });
      }

      // Universal Ledger (Ledger table) - SUPPLIER
      await createLedgerEntry(tx, {
        shopId,
        entityType: "SUPPLIER",
        entityId: supplierId,
        date: new Date(String(date)),
        description: `Purchase Invoice ${invoiceNumber}`,
        debit: totalAmount,
        credit: 0,
        referenceType: "PURCHASE",
        referenceId: purchase.id,
      });
      if (paid > 0) {
        await createLedgerEntry(tx, {
          shopId,
          entityType: "SUPPLIER",
          entityId: supplierId,
          date: new Date(String(date)),
          description: `Payment for Invoice ${invoiceNumber}`,
          debit: 0,
          credit: paid,
          referenceType: "PAYMENT",
          referenceId: purchase.id,
        });
      }

      return purchase;
    });

    logActivity({
      userId,
      shopId,
      action: "CREATE_PURCHASE",
      module: "Purchase",
      details: `Purchase Invoice ${invoiceNumber}`,
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      message: "Purchase saved successfully",
      ...result,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((error as Error).message === "FORBIDDEN_OWNER_ONLY") {
      return NextResponse.json(
        { error: "Only owners can create purchases. Staff cannot change purchase price." },
        { status: 403 }
      );
    }
    console.error("[Purchases POST]", error);
    const msg = error instanceof Error ? error.message : "Failed to create purchase";
    const isValidationError =
      msg.includes("IMEI") ||
      msg.includes("not found") ||
      msg.includes("Duplicate") ||
      msg.includes("Invalid") ||
      msg.includes("Chart of accounts") ||
      msg.includes("required");
    return NextResponse.json(
      { error: msg, success: false },
      { status: isValidationError ? 400 : 500 }
    );
  }
}
