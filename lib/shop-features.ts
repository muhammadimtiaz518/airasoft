import { prisma } from "@/lib/prisma";

/** Feature codes used for menu and API guards */
export const FEATURE_CODES = [
  "POS",
  "ACCESSORIES",
  "USED_MOBILES",
  "REPAIRS",
  "WARRANTY",
  "LUCKY_DRAW",
  "AI_TOOLS",
  "AI_PRICE_SUGGESTION",
  "CLOUD_BACKUP",
  "STAFF_MANAGEMENT",
  "ADVANCED_REPORTS",
] as const;

export type FeatureCode = (typeof FEATURE_CODES)[number];

/**
 * Default enablement when a shop has no explicit ShopFeature row.
 * NOTE: Lucky Draw is disabled by default and must be enabled by admin per shop.
 */
const DEFAULT_FEATURE_ENABLED: Partial<Record<FeatureCode, boolean>> = {
  LUCKY_DRAW: false,
};

function defaultEnabledFor(code: string): boolean {
  if ((DEFAULT_FEATURE_ENABLED as Record<string, boolean | undefined>)[code] !== undefined) {
    return Boolean((DEFAULT_FEATURE_ENABLED as Record<string, boolean | undefined>)[code]);
  }
  return true;
}

async function getAllKnownFeatureCodes(): Promise<string[]> {
  const dbCodes = await prisma.feature.findMany({ select: { code: true } });
  const all = new Set<string>([...(FEATURE_CODES as unknown as string[]), ...dbCodes.map((c) => c.code)]);
  return Array.from(all);
}

/**
 * Get set of enabled feature codes for a shop.
 * If a shop has no ShopFeature row for a feature, it uses DEFAULT_FEATURE_ENABLED (otherwise default on).
 */
export async function getEnabledFeatureCodes(shopId: number): Promise<Set<string>> {
  const shop = await prisma.shop.findUnique({
    where: { id: shopId },
    include: {
      shopFeatures: {
        include: { feature: { select: { code: true } } },
      },
    },
  });
  if (!shop) return new Set();

  const allCodes = await getAllKnownFeatureCodes();
  const enabled = new Set<string>();

  for (const code of allCodes) {
    const sf = shop.shopFeatures.find((s) => s.feature.code === code);
    if (sf === undefined) {
      if (defaultEnabledFor(code)) enabled.add(code);
    } else if (sf.enabled) {
      enabled.add(code);
    }
  }
  return enabled;
}

/**
 * Check if a feature is enabled for a shop.
 * Missing ShopFeature = uses DEFAULT_FEATURE_ENABLED (otherwise default on).
 */
export async function isFeatureEnabled(shopId: number, featureCode: string): Promise<boolean> {
  const enabled = await getEnabledFeatureCodes(shopId);
  return enabled.has(featureCode);
}

/**
 * Get map of featureCode -> enabled for a shop (for admin/API).
 */
export async function getShopFeatureMap(shopId: number): Promise<Record<string, boolean>> {
  const shopFeatures = await prisma.shopFeature.findMany({
    where: { shopId },
    include: { feature: { select: { code: true } } },
  });
  const map: Record<string, boolean> = {};
  const allCodes = await getAllKnownFeatureCodes();
  for (const code of allCodes) {
    const sf = shopFeatures.find((s) => s.feature.code === code);
    map[code] = sf === undefined ? defaultEnabledFor(code) : sf.enabled;
  }
  return map;
}

/**
 * If feature is disabled for shop, returns a 403 NextResponse to return from the route.
 * Use in API routes: const err = await requireFeature(shopId, "POS"); if (err) return err;
 */
export async function requireFeature(
  shopId: number,
  featureCode: string
): Promise<import("next/server").NextResponse | null> {
  const ok = await isFeatureEnabled(shopId, featureCode);
  if (!ok) {
    const { NextResponse } = await import("next/server");
    return NextResponse.json(
      { error: "This feature is not enabled for your shop." },
      { status: 403 }
    );
  }
  return null;
}
