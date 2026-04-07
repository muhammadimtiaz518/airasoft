import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const DEFAULT_COA = [
  { code: "1000", name: "Cash", type: "ASSET" as const },
  { code: "1010", name: "Bank", type: "ASSET" as const },
  { code: "1100", name: "Inventory", type: "ASSET" as const },
  { code: "1200", name: "Accounts Receivable", type: "ASSET" as const },
  { code: "2000", name: "Accounts Payable", type: "LIABILITY" as const },
  { code: "3000", name: "Owner Capital", type: "EQUITY" as const },
  { code: "3100", name: "Retained Earnings", type: "EQUITY" as const },
  { code: "4000", name: "Sales Revenue", type: "INCOME" as const },
  { code: "5000", name: "Purchase Expense", type: "EXPENSE" as const },
];

async function seedDemoCatalog(tx: Prisma.TransactionClient, shopId: number) {
  let brand = await tx.brand.findFirst({ where: { shopId } });
  if (!brand) {
    brand = await tx.brand.create({ data: { shopId, name: "Demo Brand" } });
  }
  let category = await tx.category.findFirst({ where: { shopId } });
  if (!category) {
    category = await tx.category.create({ data: { shopId, name: "Phones" } });
  }

  const existingExchange = await tx.product.findFirst({
    where: { shopId, name: "Exchange Resale" },
    include: { variants: true },
  });
  if (!existingExchange) {
    const prod = await tx.product.create({
      data: {
        shopId,
        name: "Exchange Resale",
        brandId: brand.id,
        categoryId: category.id,
        trackIMEI: false,
      },
    });
    await tx.productVariant.create({
      data: {
        productId: prod.id,
        sku: "EX-RESALE",
        defaultPurchasePrice: 0,
        defaultSalePrice: 0,
      },
    });
  }

  for (const acc of DEFAULT_COA) {
    await tx.chartOfAccount.upsert({
      where: { shopId_code: { shopId, code: acc.code } },
      create: { shopId, ...acc },
      update: { name: acc.name, type: acc.type },
    });
  }
}

/**
 * Wipes transactional/demo data for the DEMO001 tenant only. Safe no-op if shop is not demo.
 */
export async function resetDemoData(shopId: number): Promise<void> {
  const shop = await prisma.shop.findFirst({
    where: { id: shopId, isDemo: true },
    select: { id: true },
  });
  if (!shop) {
    throw new Error("resetDemoData: not a demo shop");
  }

  await prisma.$transaction(async (tx) => {
    await tx.dealerReminder.deleteMany({ where: { shopId } });
    await tx.luckyCampaign.deleteMany({ where: { shopId } });
    await tx.syncQueue.deleteMany({ where: { shopId } });
    await tx.syncMetadata.deleteMany({ where: { shopId } });

    await tx.usedPhone.updateMany({
      where: { shopId },
      data: { saleId: null, exchangeSaleId: null },
    });

    await tx.sale.deleteMany({ where: { shopId } });
    await tx.purchase.deleteMany({ where: { shopId } });
    await tx.inventoryItem.deleteMany({ where: { shopId } });

    await tx.warrantyClaim.deleteMany({ where: { shopId } });
    await tx.warranty.deleteMany({ where: { shopId } });

    await tx.usedPhone.deleteMany({ where: { shopId } });
    await tx.usedPhoneSeller.deleteMany({ where: { shopId } });
    await tx.iMEIHistory.deleteMany({ where: { shopId } });

    await tx.stockTransfer.deleteMany({
      where: { OR: [{ fromShopId: shopId }, { toShopId: shopId }] },
    });

    await tx.stockAuditTask.deleteMany({ where: { shopId } });

    await tx.accessoryBundle.deleteMany({ where: { shopId } });
    await tx.accessoryProduct.deleteMany({ where: { shopId } });

    await tx.zakatPayment.deleteMany({ where: { shopId } });
    await tx.charityTransaction.deleteMany({ where: { shopId } });

    await tx.product.deleteMany({ where: { shopId } });

    await tx.accountingPeriod.deleteMany({ where: { shopId } });
    await tx.journalEntry.deleteMany({ where: { shopId } });
    await tx.ledgerEntry.deleteMany({ where: { shopId } });
    await tx.ledger.deleteMany({ where: { shopId } });
    await tx.dealerLedger.deleteMany({ where: { shopId } });
    await tx.dealerReturn.deleteMany({ where: { shopId } });

    await tx.expense.deleteMany({ where: { shopId } });
    await tx.dailyClosingReport.deleteMany({ where: { shopId } });
    await tx.repairJob.deleteMany({ where: { shopId } });

    await tx.activityLog.deleteMany({ where: { shopId } });
    await tx.stockAuditRecord.deleteMany({ where: { shopId } });

    await tx.staffTask.deleteMany({ where: { shopId } });
    await tx.staffBreak.deleteMany({ where: { shopId } });

    await tx.amanat.deleteMany({ where: { shopId } });
    await tx.khataCustomer.deleteMany({ where: { shopId } });

    await tx.account.deleteMany({ where: { shopId } });

    await tx.shopNotification.deleteMany({ where: { shopId } });

    await tx.systemSettings.deleteMany({ where: { shopId } });

    await seedDemoCatalog(tx, shopId);
  });
}
