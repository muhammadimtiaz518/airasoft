import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAccountIdByCode, ensureDefaultChartOfAccounts, COA_CODES } from "@/lib/accounting";
import { requireShopId, requireValidShopId } from "@/lib/shop-context";
import { requireFeature } from "@/lib/shop-features";
import { createLedgerEntry } from "@/lib/ledger-engine";
import { logActivity } from "@/lib/activity-logger";
import { getStaffSettings } from "@/lib/staff-settings";
import { getPayloadFromRequest } from "@/lib/auth";
import { createKhataFromPosSale } from "@/lib/khata-pos";
import { createLuckyTokenIfEligible } from "@/lib/lucky-draw";

const IMEI_REGEX = /^[0-9]{15}$/;

function validateImei(imei: string | null | undefined): string | null {
  if (!imei) return null;
  const trimmed = String(imei).trim();
  if (!trimmed) return null;
  if (!IMEI_REGEX.test(trimmed)) return "IMEI must be exactly 15 digits.";
  return null;
}

type SaleLineInput = {
  variantId: number;
  imei?: string | null; // Single IMEI
  imeis?: string[]; // Bulk: multiple IMEIs for dealer invoice
  inventoryId?: number | null; // Legacy; when imei provided we resolve from it
  salePrice: number; // Per-unit price when imeis[]; total when single imei
};

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const featureErr = await requireFeature(shopId, "POS");
    if (featureErr) return featureErr;
    const sales = await prisma.sale.findMany({
      where: { shopId },
      orderBy: { date: "desc" },
      include: {
        customer: { select: { id: true, name: true } },
        lines: {
          include: {
            variant: { select: { sku: true, product: { select: { name: true } } } },
            inventory: { select: { imei: true } },
          },
        },
      },
    });
    return NextResponse.json(sales);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Sales GET]", error);
    return NextResponse.json({ error: "Failed to fetch sales" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const shopId = await requireValidShopId(request);
    const featureErr = await requireFeature(shopId, "POS");
    if (featureErr) return featureErr;
    const payload = await getPayloadFromRequest(request);
    if (payload && payload.role !== "OWNER" && payload.role !== "SUPER_ADMIN") {
      const staffSettings = await getStaffSettings(shopId);
      if (!staffSettings.allowStaffPosSale) {
        return NextResponse.json(
          { error: "Staff are not allowed to create sales. Enable in Settings → Staff Permissions." },
          { status: 403 }
        );
      }
    }
    const body = await request.json();
    const {
      customerId: bodyCustomerId,
      customerName,
      customerPhone,
      customerType,
      invoiceNo,
      date,
      paidAmount = 0,
      paymentMethod = "Cash",
      paymentSplit,
      lines,
      accessoryLines = [],
      overrideCreditLimit,
      exchange,
      discount = 0,
      luckyDrawContribution = 0,
      customerPhoneOverride,
    } = body;

    const linesArr = Array.isArray(lines) ? lines : [];
    const accessoryLinesArr = Array.isArray(accessoryLines) ? accessoryLines : [];
    if (!invoiceNo || (linesArr.length === 0 && accessoryLinesArr.length === 0)) {
      return NextResponse.json(
        { error: "invoiceNo and at least one line (phones or accessories) required" },
        { status: 400 }
      );
    }

    const trimmedName = customerName ? String(customerName).trim() : "";
    const trimmedPhone = customerPhone ? String(customerPhone).trim().replace(/\D/g, "") || null : null;
    let customerId: number;

    if (bodyCustomerId != null && bodyCustomerId !== "") {
      const existing = await prisma.customer.findFirst({
        where: { id: Number(bodyCustomerId), shopId },
        select: { id: true },
      });
      if (existing) {
        customerId = existing.id;
      } else {
        return NextResponse.json({ error: "Customer not found" }, { status: 400 });
      }
    } else if (!trimmedName && !trimmedPhone) {
      return NextResponse.json(
        { error: "Customer name, phone, or customerId is required" },
        { status: 400 }
      );
    } else {
      let existing: { id: number } | null = null;
      if (trimmedPhone && trimmedPhone.length >= 4) {
        const byPhone = await prisma.customer.findMany({
          where: { shopId, phone: { not: null } },
          select: { id: true, phone: true },
        });
        existing = byPhone.find((c) => c.phone && c.phone.replace(/\D/g, "").includes(trimmedPhone)) ?? null;
      }
      if (!existing && trimmedName) {
        existing = await prisma.customer.findFirst({
          where: { shopId, name: { equals: trimmedName, mode: "insensitive" } },
          select: { id: true },
        });
      }
      if (existing) {
        customerId = existing.id;
      } else {
        const displayName = trimmedName || (trimmedPhone ? `Customer ${trimmedPhone}` : "Walk-in");
        const existingByPhone =
          trimmedPhone && trimmedPhone.length >= 4
            ? (await prisma.customer.findMany({
                where: { shopId, phone: { not: null } },
                select: { id: true, phone: true },
              })).find((c) => c.phone && c.phone.replace(/\D/g, "") === trimmedPhone)
            : null;
        if (existingByPhone) {
          customerId = existingByPhone.id;
        } else {
          const newType =
            customerType === "DEALER" || customerType === "REGULAR"
              ? (customerType as "DEALER" | "REGULAR")
              : "WALK_IN";
          const created = await prisma.customer.create({
            data: {
              shopId,
              name: displayName,
              phone: trimmedPhone ? String(trimmedPhone) : null,
              address: null,
              creditLimit: null,
              type: newType,
            },
          });
          customerId = created.id;
        }
      }
    }

    // Expand bulk lines (imeis[]) into individual lines
    const expandedLines: SaleLineInput[] = [];
    for (const l of linesArr as SaleLineInput[]) {
      const imeis = Array.isArray(l.imeis) ? l.imeis.map((s) => String(s).trim()).filter(Boolean) : [];
      if (imeis.length > 0) {
        const unitPrice = Number(l.salePrice) || 0;
        for (const imei of imeis) {
          expandedLines.push({ variantId: l.variantId, imei, salePrice: unitPrice });
        }
      } else {
        expandedLines.push(l);
      }
    }

    const phonesTotal = expandedLines.reduce(
      (sum, l) => sum + (Number(l.salePrice) || 0),
      0
    );
    const accessoriesTotal = accessoryLinesArr.reduce(
      (sum, l: { accessoryProductId: number; quantity: number; salePrice: number }) =>
        sum + (Number(l.quantity) || 0) * (Number(l.salePrice) || 0),
      0
    );
    const luckyContrib = Math.max(0, Number(luckyDrawContribution) || 0);
    const totalAmount = phonesTotal + accessoriesTotal + luckyContrib;
    const exchangeValue = exchange?.value != null ? Number(exchange.value) || 0 : 0;
    const discountAmount = Math.max(0, Number(discount) || 0);
    const finalPayable = Math.max(0, totalAmount - discountAmount - exchangeValue);
    const split = paymentSplit && typeof paymentSplit === "object"
      ? {
          cash: Math.max(0, Number(paymentSplit.cash) || 0),
          bank: Math.max(0, Number(paymentSplit.bank) || 0),
          card: Math.max(0, Number(paymentSplit.card) || 0),
        }
      : null;
    const paid = split
      ? split.cash + split.bank + split.card
      : Number(paidAmount) || 0;
    const dueAmount = Math.max(0, finalPayable - paid);

    const customer = await prisma.customer.findFirst({
      where: { id: customerId, shopId },
      select: { creditLimit: true, type: true, status: true },
    });
    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 400 });
    }
    if (customer.status === "BLOCKED") {
      return NextResponse.json({ error: "Customer is blocked. Cannot process sales." }, { status: 400 });
    }

    const allowCredit = customer.type === "DEALER" || customer.type === "REGULAR";
    if (!allowCredit && paid < finalPayable) {
      return NextResponse.json(
        { error: `Full payment required for walk-in. Paid amount must be at least ${finalPayable}` },
        { status: 400 }
      );
    }
    if (allowCredit && paid < 0) {
      return NextResponse.json({ error: "Paid amount cannot be negative" }, { status: 400 });
    }

    if (customer.creditLimit != null && !overrideCreditLimit) {
      const currentReceivable = await prisma.sale.aggregate({
        where: { customerId, shopId, dueAmount: { gt: 0 } },
        _sum: { dueAmount: true },
      });
      const totalReceivable = (currentReceivable._sum.dueAmount ?? 0) + dueAmount;
      if (totalReceivable > customer.creditLimit) {
        return NextResponse.json(
          {
            error: "Customer credit limit exceeded",
            currentReceivable: currentReceivable._sum.dueAmount ?? 0,
            newDueAmount: dueAmount,
            creditLimit: customer.creditLimit,
          },
          { status: 400 }
        );
      }
    }

    // Lucky Draw: require customer phone when campaign is active
    const marketingSettings = await prisma.systemSettings.findUnique({
      where: { shopId_key: { shopId, key: "marketing" } },
    });
    const marketing = (marketingSettings?.value as Record<string, unknown>) ?? {};
    if (marketing.enableLuckyDraw) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const activeCampaign = await prisma.luckyCampaign.findFirst({
        where: {
          shopId,
          status: "ACTIVE",
          startDate: { lte: today },
          endDate: { gte: today },
        },
      });
      if (activeCampaign) {
        const custForPhone = await prisma.customer.findUnique({
          where: { id: customerId },
          select: { phone: true },
        });
        const hasPhone =
          (custForPhone?.phone && custForPhone.phone.trim().length >= 4) ||
          (trimmedPhone && trimmedPhone.length >= 4);
        if (!hasPhone) {
          return NextResponse.json(
            { error: "Customer phone required for Lucky Draw participation" },
            { status: 400 }
          );
        }
      }
    }

    await ensureDefaultChartOfAccounts(shopId);

    const userIdHeader = request.headers.get("x-user-id");
    const createdById = userIdHeader ? parseInt(userIdHeader, 10) : null;

    const result = await prisma.$transaction(async (tx) => {
      const sale = await tx.sale.create({
        data: {
          shopId,
          invoiceNo: String(invoiceNo),
          customerId,
          createdById: Number.isNaN(createdById as number) ? null : createdById,
          date: date ? new Date(String(date)) : new Date(),
          totalAmount,
          paidAmount: paid,
          dueAmount,
          paymentMethod: String(paymentMethod || "Cash"),
        },
      });

      let totalCOGS = 0;
      const usedImeis = new Set<string>();

      for (const line of expandedLines) {
        const variantId = Number(line.variantId);
        const imei = line.imei ? String(line.imei).trim() : null;
        const inventoryId = line.inventoryId ? Number(line.inventoryId) : null;
        const salePrice = Number(line.salePrice) || 0;
        if (!variantId || salePrice <= 0) continue;

        const variant = await tx.productVariant.findUnique({
          where: { id: variantId },
          include: { product: true },
        });
        if (!variant) throw new Error(`Variant ${variantId} not found`);

        let costPrice = 0;
        let invId: number | null = null;

        if (variant.product.trackIMEI) {
          // Strict IMEI mode: IMEI must be provided
          if (!imei) {
            throw new Error(`IMEI is required for ${variant.product.name} — ${variant.sku}`);
          }
          const imeiErr = validateImei(imei);
          if (imeiErr) throw new Error(imeiErr);
          if (usedImeis.has(imei)) {
            throw new Error(`Duplicate IMEI: ${imei} already in this invoice`);
          }

          const item = await tx.inventoryItem.findFirst({
            where: { imei, status: "IN_STOCK", shopId },
            include: { variant: true },
          });
          if (!item) {
            throw new Error("IMEI not available");
          }
          if (item.variantId !== variantId) {
            throw new Error("IMEI does not belong to selected model");
          }

          usedImeis.add(imei);
          costPrice = item.purchasePrice;
          invId = item.id;
          const salePriceVal = Number(line.salePrice) || 0;
          await tx.inventoryItem.update({
            where: { id: item.id },
            data: {
              status: "SOLD",
              soldAt: new Date(),
              customerId: sale.customerId,
              salePrice: salePriceVal,
              profit: salePriceVal - costPrice,
            },
          });
        } else {
          // Non-IMEI products: allow inventoryId or imei lookup
          if (imei) {
            const item = await tx.inventoryItem.findFirst({
              where: { imei, status: "IN_STOCK", shopId },
              include: { variant: true },
            });
            if (!item) throw new Error("IMEI not available");
            const imeiErr = validateImei(imei);
            if (imeiErr) throw new Error(imeiErr);
            if (item.variantId !== variantId) throw new Error("IMEI does not belong to selected model");
            if (usedImeis.has(imei)) throw new Error(`Duplicate IMEI: ${imei}`);
            usedImeis.add(imei);
            costPrice = item.purchasePrice;
            invId = item.id;
            const salePriceVal = Number(line.salePrice) || 0;
            await tx.inventoryItem.update({
              where: { id: item.id },
              data: {
                status: "SOLD",
                soldAt: new Date(),
                customerId: sale.customerId,
                salePrice: salePriceVal,
                profit: salePriceVal - costPrice,
              },
            });
          } else if (inventoryId) {
            const item = await tx.inventoryItem.findUnique({
              where: { id: inventoryId },
              include: { variant: true },
            });
            if (!item || item.status !== "IN_STOCK" || item.shopId !== shopId) {
              throw new Error(`Inventory item ${inventoryId} not found or already sold`);
            }
            if (item.variantId !== variantId) {
              throw new Error(`Inventory item does not match variant`);
            }
            costPrice = item.purchasePrice;
            invId = item.id;
            const salePriceVal = Number(line.salePrice) || 0;
            await tx.inventoryItem.update({
              where: { id: inventoryId },
              data: {
                status: "SOLD",
                soldAt: new Date(),
                customerId: sale.customerId,
                salePrice: salePriceVal,
                profit: salePriceVal - costPrice,
              },
            });
          } else {
            const available = await tx.inventoryItem.findFirst({
              where: { variantId, status: "IN_STOCK", shopId },
            });
            if (!available) {
              throw new Error(`No stock available for variant ${variant.sku}`);
            }
            costPrice = available.purchasePrice;
            invId = available.id;
            const salePriceVal = Number(line.salePrice) || 0;
            await tx.inventoryItem.update({
              where: { id: available.id },
              data: {
                status: "SOLD",
                soldAt: new Date(),
                customerId: sale.customerId,
                salePrice: salePriceVal,
                profit: salePriceVal - costPrice,
              },
            });
          }
        }

        await tx.saleLine.create({
          data: {
            saleId: sale.id,
            variantId,
            inventoryId: invId,
            salePrice,
            costPrice,
          },
        });

        // Create warranty record for IMEI items
        if (invId) {
          const soldItem = await tx.inventoryItem.findUnique({
            where: { id: invId },
            include: { variant: { include: { product: true } } },
          });
          if (soldItem?.imei) {
            const warrantyMonths = soldItem.warrantyMonths ?? 12;
            const saleDate = sale.date;
            const expiryDate = new Date(saleDate);
            expiryDate.setMonth(expiryDate.getMonth() + warrantyMonths);
            const model = `${soldItem.variant.product.name} — ${soldItem.variant.sku}`;
            await tx.warranty.upsert({
              where: { shopId_imei: { shopId, imei: soldItem.imei } },
              create: {
                shopId,
                imei: soldItem.imei,
                model,
                customerId: sale.customerId,
                saleDate,
                warrantyMonths,
                expiryDate,
              },
              update: {
                model,
                customerId: sale.customerId,
                saleDate,
                warrantyMonths,
                expiryDate,
              },
            });
          }
        }

        totalCOGS += costPrice;
      }

      // Process accessory lines
      let accessoryCOGS = 0;
      for (const al of accessoryLinesArr as { accessoryProductId: number; quantity: number; salePrice?: number }[]) {
        const accessoryProductId = Number(al.accessoryProductId);
        const quantity = parseInt(String(al.quantity), 10) || 1;
        const salePrice = Number(al.salePrice) || 0;
        if (!accessoryProductId || quantity < 1) continue;

        const acc = await tx.accessoryProduct.findFirst({
          where: { id: accessoryProductId, shopId },
        });
        if (!acc) throw new Error(`Accessory product ${accessoryProductId} not found`);
        if (acc.stockQuantity < quantity) {
          throw new Error(`Insufficient stock for ${acc.name}. Available: ${acc.stockQuantity}`);
        }

        const costPrice = acc.purchasePrice * quantity;
        accessoryCOGS += costPrice;

        await tx.accessorySaleLine.create({
          data: {
            saleId: sale.id,
            accessoryProductId,
            quantity,
            salePrice,
            costPrice,
          },
        });
        await tx.accessoryProduct.update({
          where: { id: accessoryProductId },
          data: { stockQuantity: { decrement: quantity } },
        });
      }

      const salesRevenueId = await getAccountIdByCode(COA_CODES.SALES_REVENUE, shopId, tx);
      const invAccountId = await getAccountIdByCode(COA_CODES.INVENTORY, shopId, tx);
      const cogsAccountId = await getAccountIdByCode(COA_CODES.COGS, shopId, tx);

      const journalDebitLines: { accountId: number; debit: number; credit: number }[] = [];
      const revenueCredit = finalPayable;
      const totalCOGSAll = totalCOGS + accessoryCOGS;

      if (split && (split.cash > 0 || split.bank > 0 || split.card > 0)) {
        if (split.cash > 0) {
          const cashId = await getAccountIdByCode(COA_CODES.CASH, shopId, tx);
          journalDebitLines.push({ accountId: cashId, debit: split.cash, credit: 0 });
        }
        if (split.bank > 0) {
          const bankId = await getAccountIdByCode(COA_CODES.BANK, shopId, tx);
          journalDebitLines.push({ accountId: bankId, debit: split.bank, credit: 0 });
        }
        if (split.card > 0) {
          const cardId = await getAccountIdByCode(COA_CODES.CARD, shopId, tx);
          journalDebitLines.push({ accountId: cardId, debit: split.card, credit: 0 });
        }
        if (dueAmount > 0) {
          const recvId = await getAccountIdByCode(COA_CODES.RECEIVABLES, shopId, tx);
          journalDebitLines.push({ accountId: recvId, debit: dueAmount, credit: 0 });
        }
      } else {
        const isCash = String(paymentMethod || "Cash").toLowerCase() === "cash";
        const debitAccountId = await getAccountIdByCode(
          isCash ? COA_CODES.CASH : COA_CODES.RECEIVABLES,
          shopId,
          tx
        );
        journalDebitLines.push({ accountId: debitAccountId, debit: revenueCredit, credit: 0 });
      }

      await tx.journalEntry.create({
        data: {
          shopId,
          reference: `Sale ${invoiceNo}`,
          date: sale.date,
          memo: `Sales invoice ${invoiceNo}`,
          lines: {
            create: [
              ...journalDebitLines,
              { accountId: salesRevenueId, debit: 0, credit: revenueCredit },
            ],
          },
        },
      });

      if (totalCOGSAll > 0) {
        await tx.journalEntry.create({
          data: {
            shopId,
            reference: `COGS ${invoiceNo}`,
            date: sale.date,
            memo: `Cost of goods sold - Invoice ${invoiceNo}`,
            lines: {
              create: [
                { accountId: cogsAccountId, debit: totalCOGSAll, credit: 0 },
                { accountId: invAccountId, debit: 0, credit: totalCOGSAll },
              ],
            },
          },
        });
      }

      const cust = await tx.customer.findUnique({
        where: { id: customerId },
        select: { type: true },
      });
      const isDealerOrRegular = cust?.type === "DEALER" || cust?.type === "REGULAR";
      const partyType = cust?.type === "DEALER" ? "DEALER" : "CUSTOMER";

      if (isDealerOrRegular) {
        const lastEntry = await tx.ledgerEntry.findFirst({
          where: { shopId, partyType, partyId: String(customerId) },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          select: { balance: true },
        });
        let runningBalance = lastEntry?.balance ?? 0;

        runningBalance += finalPayable;
        await tx.ledgerEntry.create({
          data: {
            shopId,
            partyType,
            partyId: String(customerId),
            type: "SALE",
            description: `Sale Invoice ${invoiceNo}`,
            debit: finalPayable,
            credit: 0,
            balance: runningBalance,
            referenceId: String(sale.id),
          },
        });

        if (paid > 0) {
          runningBalance -= paid;
          await tx.ledgerEntry.create({
            data: {
              shopId,
              partyType,
              partyId: String(customerId),
              type: "PAYMENT",
              description: `Payment for Invoice ${invoiceNo}`,
              debit: 0,
              credit: paid,
              balance: runningBalance,
              referenceId: String(sale.id),
            },
          });
        }

        await tx.customer.update({
          where: { id: customerId },
          data: { balance: runningBalance },
        });
      }

      // DealerLedger (dealer khata) - only for dealers
      if (cust?.type === "DEALER") {
        const lastLedger = await tx.dealerLedger.findFirst({
          where: { dealerId: customerId, shopId },
          orderBy: [{ date: "desc" }, { id: "desc" }],
          select: { balance: true },
        });
        const lastEntry = await tx.ledgerEntry.findFirst({
          where: { shopId, partyType: "DEALER", partyId: String(customerId) },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          select: { balance: true },
        });
        let ledgerBalance = lastLedger?.balance ?? lastEntry?.balance ?? 0;

        ledgerBalance += finalPayable;
        await tx.dealerLedger.create({
          data: {
            dealerId: customerId,
            shopId,
            date: sale.date,
            description: `Sale Invoice ${invoiceNo}`,
            debit: finalPayable,
            credit: 0,
            balance: ledgerBalance,
            referenceType: "SALE",
            referenceId: String(sale.id),
          },
        });

        if (paid > 0) {
          ledgerBalance -= paid;
          await tx.dealerLedger.create({
            data: {
              dealerId: customerId,
              shopId,
              date: sale.date,
              description: `Payment for Invoice ${invoiceNo}`,
              debit: 0,
              credit: paid,
              balance: ledgerBalance,
              referenceType: "PAYMENT",
              referenceId: String(sale.id),
            },
          });
        }

        await tx.customer.update({
          where: { id: customerId },
          data: { balance: ledgerBalance },
        });
      }

      // Universal Ledger (Ledger table) - for CUSTOMER and DEALER
      if (isDealerOrRegular) {
        const entityType = cust?.type === "DEALER" ? "DEALER" : "CUSTOMER";
        const entityId = String(customerId);
        await createLedgerEntry(tx, {
          shopId,
          entityType,
          entityId,
          date: sale.date,
          description: `Sale Invoice ${invoiceNo}`,
          debit: finalPayable,
          credit: 0,
          referenceType: "SALE",
          referenceId: String(sale.id),
        });
        if (paid > 0) {
          await createLedgerEntry(tx, {
            shopId,
            entityType,
            entityId,
            date: sale.date,
            description: `Payment for Invoice ${invoiceNo}`,
            debit: 0,
            credit: paid,
            referenceType: "PAYMENT",
            referenceId: String(sale.id),
          });
        }
      }

      if (exchangeValue > 0 && exchange?.model) {
        await tx.exchangeItem.create({
          data: {
            shopId,
            saleId: sale.id,
            model: String(exchange.model).trim() || "Unknown",
            imei: exchange.imei ? String(exchange.imei).trim() || null : null,
            condition: ["Good", "Average", "Damaged"].includes(String(exchange.condition))
              ? String(exchange.condition)
              : "Average",
            value: exchangeValue,
          },
        });
      }

      // Digital Khata Pro: auto-add credit sale to Khata
      if (dueAmount > 0) {
        await createKhataFromPosSale(tx, shopId, customerId, dueAmount, invoiceNo);
      }

      // Lucky Draw: create token if eligible
      const custForToken = await tx.customer.findUnique({
        where: { id: customerId },
        select: { name: true, phone: true },
      });
      const variantIds = expandedLines.map((l) => Number(l.variantId));
      const tokenPhone =
        (customerPhoneOverride && String(customerPhoneOverride).trim().length >= 4)
          ? String(customerPhoneOverride).trim()
          : custForToken?.phone ?? trimmedPhone;
      await createLuckyTokenIfEligible(tx, {
        shopId,
        saleId: sale.id,
        invoiceNo,
        totalAmount: finalPayable,
        paidAmount: paid,
        customerName: (custForToken?.name ?? trimmedName) || "Walk-in",
        customerPhone: tokenPhone,
        variantIds,
      });

      return tx.sale.findUnique({
        where: { id: sale.id },
        include: {
          customer: true,
          lines: { include: { variant: { include: { product: true } } } },
          accessoryLines: true,
        },
      });
    });

    if (createdById && result) {
      logActivity({
        userId: createdById,
        shopId,
        action: "CREATE_INVOICE",
        module: "Sales",
        details: `Invoice ${invoiceNo}`,
      }).catch(() => {});

      // Staff commission: profit × staff's commission %
      const lineProfit = (result.lines as { salePrice: number; costPrice: number }[]).reduce(
        (s, l) => s + (Number(l.salePrice) || 0) - (Number(l.costPrice) || 0),
        0
      );
      const accLines = Array.isArray((result as { accessoryLines?: unknown }).accessoryLines)
        ? (result as { accessoryLines: { salePrice: number; costPrice: number }[] }).accessoryLines
        : [];
      const accProfit = accLines.reduce(
        (s, l) => s + (Number(l.salePrice) || 0) - (Number(l.costPrice) || 0),
        0
      );
      const profit = lineProfit + accProfit;
      if (profit > 0) {
        const creator = await prisma.user.findUnique({
          where: { id: createdById },
          select: { commissionPerSale: true },
        });
        const pct = creator?.commissionPerSale != null ? Number(creator.commissionPerSale) : 0;
        if (pct > 0) {
          const amount = Math.round((profit * pct) / 100 * 100) / 100;
          await prisma.staffCommission.create({
            data: {
              staffId: createdById,
              saleId: result.id,
              invoiceNo: result.invoiceNo,
              profit,
              percent: pct,
              amount,
            },
          }).catch(() => {});
        }
      }
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("[Sales POST]", error);
    const msg = error instanceof Error ? error.message : "Failed to create sale";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
