/**
 * Input validation utilities - prevent SQL injection, XSS, invalid data.
 * Use for: email, phone, IMEI, and other user inputs.
 */

/** Email format - basic RFC 5322 compliant */
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

/** Phone - digits, optional + at start, 10-15 chars */
const PHONE_REGEX = /^\+?[0-9]{10,15}$/;

/** IMEI must be exactly 15 digits */
const IMEI_REGEX = /^[0-9]{15}$/;

export function isValidEmail(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return trimmed.length <= 254 && EMAIL_REGEX.test(trimmed);
}

export function isValidPhone(value: unknown): boolean {
  if (value == null) return true; // optional
  if (typeof value !== "string") return false;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 15;
}

export function isValidIMEI(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return IMEI_REGEX.test(trimmed);
}

/** Validate IMEI - returns error message or null if valid */
export function validateIMEI(value: unknown): string | null {
  if (value == null || value === "") return null;
  const s = String(value).trim();
  if (s.length !== 15) return "IMEI must be exactly 15 digits";
  if (!/^[0-9]+$/.test(s)) return "IMEI must contain only digits";
  return null;
}

/** Sanitize string for safe display - escape HTML to prevent XSS */
export function escapeHtml(str: unknown): string {
  if (str == null) return "";
  const s = String(str);
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/** Sanitize for use in attributes - truncate and escape */
export function sanitizeForAttribute(str: unknown, maxLen = 200): string {
  if (str == null) return "";
  const s = String(str).slice(0, maxLen);
  return escapeHtml(s);
}
