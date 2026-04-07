import { prisma } from "@/lib/prisma";

export type PlanFeatures = {
  staffLimit: number; // -1 = unlimited
  aiEnabled: boolean;
  luckyDraw: boolean;
  cloudBackup: boolean;
};

/** Default features per shop (Plan removed; Feature Control used for module toggles). */
const DEFAULTS: PlanFeatures = {
  staffLimit: -1,
  aiEnabled: true,
  luckyDraw: true,
  cloudBackup: true,
};

/**
 * Get the plan features for a shop. Returns defaults (unlimited staff, features on).
 * Feature Control (ShopFeature) continues to enable/disable modules per shop.
 */
export async function getPlanFeatures(_shopId: number): Promise<PlanFeatures> {
  return { ...DEFAULTS };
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
