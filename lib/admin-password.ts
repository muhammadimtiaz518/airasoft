import { randomBytes } from "crypto";

const ALPHANUM = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

/** Cryptographically random password for new shop owner or admin reset (not user-chosen). */
export function generateRandomPassword(length = 14): string {
  const buf = randomBytes(length);
  let s = "";
  for (let i = 0; i < length; i++) {
    s += ALPHANUM[buf[i]! % ALPHANUM.length];
  }
  return s;
}
