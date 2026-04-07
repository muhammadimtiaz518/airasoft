import { prisma } from "@/lib/prisma";

export const ACTIVITY_ACTIONS = [
  "CREATE_INVOICE",
  "EDIT_INVOICE",
  "DELETE_INVOICE",
  "RECORD_PAYMENT",
  "EDIT_STOCK",
  "CREATE_PURCHASE",
  "EDIT_PURCHASE",
  "PRICE_CHANGED",
  "LOGIN",
  "LOGOUT",
  "USER_CREATED",
  "SETTINGS_CHANGED",
  "USED_MOBILE_ENTRY",
  "CLOSE_DAY",
] as const;

export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];

export const MODULES = ["POS", "Sales", "Purchase", "Inventory", "Reports", "Settings", "Daily Closing"] as const;
export type ActivityModule = (typeof MODULES)[number];

export async function logActivity(params: {
  userId: number;
  shopId: number;
  action: string;
  module: ActivityModule;
  details?: string;
}): Promise<void> {
  try {
    await prisma.activityLog.create({
      data: {
        userId: params.userId,
        shopId: params.shopId,
        action: params.action,
        module: params.module,
        details: params.details ?? null,
      },
    });
  } catch (err) {
    console.error("[ActivityLog]", err);
  }
}
