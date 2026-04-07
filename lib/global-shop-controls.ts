import { prisma } from "@/lib/prisma";

/** Master toggles in Settings → System: when false, feature is off for everyone. */
export type GlobalShopControls = {
  enablePosSystem: boolean;
  enableDiscountSystem: boolean;
  enablePriceVisibility: boolean;
  enableStockAudit: boolean;
  enableTasks: boolean;
  enableExpenseSystem: boolean;
};

const DEFAULTS: GlobalShopControls = {
  enablePosSystem: true,
  enableDiscountSystem: true,
  enablePriceVisibility: true,
  enableStockAudit: true,
  enableTasks: true,
  enableExpenseSystem: true,
};

function readBool(v: unknown, fallback: boolean): boolean {
  return typeof v === "boolean" ? v : fallback;
}

export async function getGlobalShopControls(shopId: number): Promise<GlobalShopControls> {
  try {
    const row = await prisma.systemSettings.findUnique({
      where: { shopId_key: { shopId, key: "system" } },
    });
    const v = row?.value && typeof row.value === "object" && !Array.isArray(row.value) ? (row.value as Record<string, unknown>) : {};
    return {
      enablePosSystem: readBool(v.enablePosSystem, DEFAULTS.enablePosSystem),
      enableDiscountSystem: readBool(v.enableDiscountSystem, DEFAULTS.enableDiscountSystem),
      enablePriceVisibility: readBool(v.enablePriceVisibility, DEFAULTS.enablePriceVisibility),
      enableStockAudit: readBool(v.enableStockAudit, DEFAULTS.enableStockAudit),
      enableTasks: readBool(v.enableTasks, DEFAULTS.enableTasks),
      enableExpenseSystem: readBool(v.enableExpenseSystem, DEFAULTS.enableExpenseSystem),
    };
  } catch {
    return { ...DEFAULTS };
  }
}
