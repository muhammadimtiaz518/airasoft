import type { PrismaClient } from "@/app/generated/prisma/client";

type TxClient = Omit<PrismaClient, "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends">;

/**
 * When POS sale is on credit (dueAmount > 0), create KhataTransaction.
 * Finds or creates KhataCustomer by matching sale customer phone/name.
 */
export async function createKhataFromPosSale(
  tx: TxClient,
  shopId: number,
  customerId: number,
  dueAmount: number,
  invoiceNo: string
): Promise<void> {
  if (dueAmount <= 0) return;

  const customer = await tx.customer.findFirst({
    where: { id: customerId, shopId },
    select: { id: true, name: true, phone: true },
  });
  if (!customer) return;

  const phone = customer.phone?.trim() || null;
  const name = customer.name?.trim() || "Customer";
  const phoneDigits = phone?.replace(/\D/g, "") || "";

  const allKhata = await tx.khataCustomer.findMany({ where: { shopId } });
  let khataCustomer = phoneDigits.length >= 4
    ? allKhata.find((k) => k.phone && k.phone.replace(/\D/g, "").includes(phoneDigits))
    : null;

  if (!khataCustomer) {
    khataCustomer = allKhata.find((k) => k.name.toLowerCase() === name.toLowerCase()) ?? null;
  }

  if (!khataCustomer) {
    khataCustomer = await tx.khataCustomer.create({
      data: {
        shopId,
        name,
        phone: customer.phone || null,
      },
    });
  }

  const newBalance = khataCustomer.balance + dueAmount;

  await tx.khataTransaction.create({
    data: {
      customerId: khataCustomer.id,
      type: "pos_sale",
      amount: dueAmount,
      balance: newBalance,
      note: `POS Sale Invoice ${invoiceNo}`,
      source: "POS_SALE",
    },
  });

  await tx.khataCustomer.update({
    where: { id: khataCustomer.id },
    data: { balance: newBalance },
  });
}
