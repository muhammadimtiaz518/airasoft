import { prisma } from "@/lib/prisma";

const COA_CODES = {
  INVENTORY: "1100",
  ACCOUNTS_PAYABLE: "2000",
  CASH: "1000",
  BANK: "1010",
  CARD: "1020",
  RECEIVABLES: "1200",
  SALES_REVENUE: "4000",
  COGS: "5000",
} as const;

const DEFAULT_CHART_OF_ACCOUNTS = [
  { code: "1000", name: "Cash", type: "ASSET" as const },
  { code: "1010", name: "Bank", type: "ASSET" as const },
  { code: "1020", name: "Card", type: "ASSET" as const },
  { code: "1100", name: "Inventory", type: "ASSET" as const },
  { code: "1200", name: "Accounts Receivable", type: "ASSET" as const },
  { code: "2000", name: "Accounts Payable", type: "LIABILITY" as const },
  { code: "3000", name: "Owner Capital", type: "EQUITY" as const },
  { code: "3100", name: "Retained Earnings", type: "EQUITY" as const },
  { code: "4000", name: "Sales Revenue", type: "INCOME" as const },
  { code: "5000", name: "Cost Of Goods Sold", type: "EXPENSE" as const },
];

type DbClient = Pick<typeof prisma, "chartOfAccount">;

export async function ensureDefaultChartOfAccounts(
  shopId: number,
  client: DbClient = prisma
): Promise<void> {
  const existing = await client.chartOfAccount.count({ where: { shopId } });
  if (existing > 0) return;

  for (const acc of DEFAULT_CHART_OF_ACCOUNTS) {
    await client.chartOfAccount.create({
      data: { shopId, ...acc },
    });
  }
}

export async function getAccountIdByCode(
  code: string,
  shopId: number,
  client: DbClient = prisma
): Promise<number> {
  let acc = await client.chartOfAccount.findUnique({
    where: { shopId_code: { shopId, code } },
    select: { id: true },
  });
  if (!acc) {
    const defaultAcc = DEFAULT_CHART_OF_ACCOUNTS.find((a) => a.code === code);
    if (defaultAcc) {
      acc = await client.chartOfAccount.create({
        data: { shopId, ...defaultAcc },
        select: { id: true },
      });
    } else {
      throw new Error(`Chart of account ${code} not found.`);
    }
  }
  return acc.id;
}

export { COA_CODES };
