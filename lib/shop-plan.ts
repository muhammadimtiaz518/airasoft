import { prisma } from "@/lib/prisma";

export type PlanFeatures = {
  staffLimit: number; // -1 = unlimited
  aiEnabled: boolean;
  luckyDraw: boolean;
  cloudBackup: boolean;
};

const DEFAULTS: PlanFeatures = {
  staffLimit: 1,
  aiEnabled: false,
  luckyDraw: false,
  cloudBackup: false,
};

/**
 * Get the plan features for a shop (from its assigned Plan).
 * If shop has no plan, returns default limits.
 */
export async function getPlanFeatures(shopId: number): Promise<PlanFeatures> {
  const shop = await prisma.shop.findUnique({
    where: { id: shopId },
    select: { planId: true, plan: true },
  });

  if (!shop?.plan) {
    return { ...DEFAULTS };
  }

  const p = shop.plan;
  return {
    staffLimit: p.staffLimit ?? DEFAULTS.staffLimit,
    aiEnabled: p.aiEnabled ?? DEFAULTS.aiEnabled,
    luckyDraw: p.luckyDraw ?? DEFAULTS.luckyDraw,
    cloudBackup: p.cloudBackup ?? DEFAULTS.cloudBackup,
  };
}

/**
 * Check if the shop can add more staff (under plan staff limit).
 * Returns true if allowed, false if at or over limit.
 */
export async function canAddStaff(shopId: number): Promise<boolean> {
  const features = await getPlanFeatures(shopId);
  if (features.staffLimit < 0) return true; // unlimited

  const count = await prisma.user.count({
    where: { shopId },
  });
  return count < features.staffLimit;
}
