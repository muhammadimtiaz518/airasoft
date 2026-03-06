import type { PrismaClient } from "@/app/generated/prisma/client";

type Tx = Omit<
  PrismaClient,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends"
>;

export async function createLuckyTokenIfEligible(
  tx: Tx,
  params: {
    shopId: number;
    saleId: number;
    invoiceNo: string;
    totalAmount: number;
    paidAmount: number;
    customerName: string;
    customerPhone: string | null;
    variantIds: number[];
  }
): Promise<{ tokenNumber: string } | null> {
  const { shopId, saleId, invoiceNo, totalAmount, paidAmount, customerName, customerPhone, variantIds } =
    params;

  if (!customerPhone || customerPhone.trim().length < 4) {
    return null;
  }
  if (paidAmount <= 0) {
    return null;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const campaign = await tx.luckyCampaign.findFirst({
    where: {
      shopId,
      status: "ACTIVE",
      startDate: { lte: today },
      endDate: { gte: today },
    },
  });

  if (!campaign) return null;
  if (totalAmount < campaign.minimumInvoiceAmount) return null;

  const eligible = (campaign.eligibleProducts as number[]) ?? [];
  const hasEligibleProduct =
    (eligible.length === 0 && variantIds.length > 0) ||
    (eligible.length > 0 && variantIds.some((v) => eligible.includes(v)));

  if (!hasEligibleProduct) return null;

  const count = await tx.luckyToken.count({ where: { campaignId: campaign.id } });
  const seq = (count + 1).toString().padStart(6, "0");
  const tokenNumber = `LD-${seq}`;

  await tx.luckyToken.create({
    data: {
      campaignId: campaign.id,
      tokenNumber,
      customerName: customerName || "Walk-in",
      customerPhone: customerPhone.trim(),
      invoiceId: saleId,
      amount: totalAmount,
      status: "ACTIVE",
    },
  });

  return { tokenNumber };
}
