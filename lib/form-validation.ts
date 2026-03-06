/**
 * Shared form validation helpers for consistent UX.
 */

export function validateRequired(value: string | undefined | null, fieldName: string): string | null {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return `${fieldName} is required.`;
  return null;
}

export function validateIMEI(imei: string | undefined | null): string | null {
  const trimmed = String(imei ?? "").trim();
  if (!trimmed) return null;
  if (!/^[0-9]{15}$/.test(trimmed)) return "IMEI must be exactly 15 digits.";
  return null;
}

export function validatePositiveNumber(
  value: string | number | undefined | null,
  fieldName: string
): string | null {
  const num = Number(value);
  if (!Number.isFinite(num)) return `${fieldName} must be a valid number.`;
  if (num < 0) return `${fieldName} must be zero or greater.`;
  return null;
}

export function validateCategory(categoryId: string | number | undefined | null): string | null {
  const id = categoryId != null ? Number(categoryId) : NaN;
  if (!Number.isInteger(id) || id < 1) return "Please select a category.";
  return null;
}
