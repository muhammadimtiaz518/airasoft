/**
 * License key format: AIR-XXXX-XXXX-XXXX (each X = alphanumeric uppercase)
 */

const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0,O,1,I to avoid confusion

function randomSegment(length: number): string {
  let s = "";
  for (let i = 0; i < length; i++) {
    s += CHARS[Math.floor(Math.random() * CHARS.length)];
  }
  return s;
}

export function generateLicenseKey(): string {
  return `AIR-${randomSegment(4)}-${randomSegment(4)}-${randomSegment(4)}`;
}

export function normalizeLicenseKey(input: string): string {
  return input.trim().toUpperCase().replace(/\s/g, "");
}

export function isValidLicenseKeyFormat(key: string): boolean {
  return /^AIR-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/i.test(normalizeLicenseKey(key));
}
