/**
 * Shop subscription helpers: expiry check, status, and default durations.
 * Used at login and for admin assignment.
 */

const DURATION_DAYS: Record<string, number> = {
  TRIAL_30: 30,
  MONTH_1: 30,
  MONTHS_3: 90,
  MONTHS_6: 180,
  YEAR_1: 365,
  YEARS_2: 730,
  LIFETIME: -1,
};

export const SUBSCRIPTION_DURATION_OPTIONS = [
  { value: "TRIAL_30", label: "1 Month Trial (30 days)", days: 30 },
  { value: "YEAR_1", label: "1 Year (365 days)", days: 365 },
  { value: "YEARS_2", label: "2 Years (730 days)", days: 730 },
  { value: "LIFETIME", label: "Lifetime (no expiration)", days: -1 },
] as const;

/** License duration for shop creation: 1 Month, 3 Months, 6 Months, 1 Year, 2 Years, Lifetime */
export const LICENSE_DURATION_OPTIONS = [
  { value: "MONTH_1", label: "1 Month", days: 30 },
  { value: "MONTHS_3", label: "3 Months", days: 90 },
  { value: "MONTHS_6", label: "6 Months", days: 180 },
  { value: "YEAR_1", label: "1 Year", days: 365 },
  { value: "YEARS_2", label: "2 Years", days: 730 },
  { value: "LIFETIME", label: "Lifetime", days: -1 },
] as const;

export function getDaysForDurationType(durationType: string | null | undefined): number {
  if (!durationType) return 30;
  return DURATION_DAYS[durationType] ?? 30;
}

export function isLifetime(shop: {
  subscriptionEndDate?: Date | string | null;
  subscriptionStatus?: string | null;
}): boolean {
  return shop.subscriptionEndDate == null && shop.subscriptionStatus === "ACTIVE";
}

export function isSubscriptionExpired(shop: {
  subscriptionEndDate?: Date | string | null;
  subscriptionStatus?: string | null;
  isDemo?: boolean | null;
}): boolean {
  if (shop.isDemo === true) return false;
  if (shop.subscriptionStatus === "EXPIRED" || shop.subscriptionStatus === "CANCELLED") return true;
  if (shop.subscriptionEndDate == null) return false; // lifetime
  const end = typeof shop.subscriptionEndDate === "string" ? new Date(shop.subscriptionEndDate) : shop.subscriptionEndDate;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  return end < today;
}

/** Days until expiry; negative if already expired; null if lifetime. */
export function daysUntilExpiry(shop: {
  subscriptionEndDate?: Date | string | null;
}): number | null {
  if (shop.subscriptionEndDate == null) return null;
  const end = typeof shop.subscriptionEndDate === "string" ? new Date(shop.subscriptionEndDate) : shop.subscriptionEndDate;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  return Math.ceil((end.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
}

export const SUBSCRIPTION_EXPIRED_MESSAGE =
  "Your subscription has expired. Please contact the administrator.";
