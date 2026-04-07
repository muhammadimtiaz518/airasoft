/**
 * License renewal: compute new expiry and status.
 * Used by admin renewal and one-click extend. Works offline with Prisma/SQLite.
 */

import { getDaysForDurationType } from "./subscription";

const EXPIRING_DAYS = 7;

export const RENEWAL_DURATION_OPTIONS = [
  { value: "MONTH_1", label: "1 Month", days: 30 },
  { value: "MONTHS_3", label: "3 Months", days: 90 },
  { value: "MONTHS_6", label: "6 Months", days: 180 },
  { value: "YEAR_1", label: "1 Year", days: 365 },
  { value: "YEARS_2", label: "2 Years", days: 730 },
  { value: "LIFETIME", label: "Lifetime", days: -1 },
] as const;

export type RenewalDurationType = (typeof RENEWAL_DURATION_OPTIONS)[number]["value"];

/**
 * Compute new expiry after renewal.
 * - If license still active (expiryDate >= today): newExpiry = current expiry + duration.
 * - If license already expired: newExpiry = today + duration.
 * - If duration is LIFETIME: return null.
 */
export function computeNewExpiry(
  currentExpiry: Date | null,
  durationType: string
): Date | null {
  if (!durationType || durationType === "LIFETIME") return null;
  const days = getDaysForDurationType(durationType);
  if (days <= 0) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const base =
    currentExpiry && new Date(currentExpiry).setHours(0, 0, 0, 0) >= today.getTime()
      ? new Date(currentExpiry)
      : today;
  base.setHours(0, 0, 0, 0);
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return next;
}

/**
 * Compute license status from expiry for display/update.
 * ACTIVE | EXPIRING (within 7 days) | EXPIRED.
 */
export function computeLicenseStatus(expiryDate: Date | null): "ACTIVE" | "EXPIRING" | "EXPIRED" {
  if (expiryDate == null) return "ACTIVE";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(expiryDate);
  exp.setHours(0, 0, 0, 0);
  if (exp < today) return "EXPIRED";
  const daysLeft = Math.ceil((exp.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
  return daysLeft <= EXPIRING_DAYS ? "EXPIRING" : "ACTIVE";
}

/** Days until expiry; null if lifetime; negative if expired. */
export function daysUntilExpiry(expiryDate: Date | string | null): number | null {
  if (expiryDate == null) return null;
  const exp = typeof expiryDate === "string" ? new Date(expiryDate) : expiryDate;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  exp.setHours(0, 0, 0, 0);
  return Math.ceil((exp.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
}

export { EXPIRING_DAYS };
