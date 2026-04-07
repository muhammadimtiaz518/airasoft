/**
 * Optional AES-256-GCM encryption for backup JSON.
 * Password-derived key for encrypt/decrypt on restore.
 */

import crypto from "crypto";

const ALGO = "aes-256-gcm";
const KEY_LEN = 32;
const IV_LEN = 16;
const TAG_LEN = 16;
const SALT = "airasoft-backup-enc-v1";
const ITERATIONS = 100000;

function deriveKey(password: string): Buffer {
  return crypto.pbkdf2Sync(password, SALT, ITERATIONS, KEY_LEN, "sha256");
}

/**
 * Encrypt backup JSON string. Returns base64-encoded object: { iv, tag, data }.
 */
export function encryptBackup(plaintext: string, password: string): string {
  const key = deriveKey(password);
  const iv = crypto.randomBytes(IV_LEN);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const enc = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  const tag = enc.subarray(enc.length - TAG_LEN);
  const data = enc.subarray(0, enc.length - TAG_LEN);
  return Buffer.from(
    JSON.stringify({
      iv: iv.toString("base64"),
      tag: tag.toString("base64"),
      data: data.toString("base64"),
    })
  ).toString("base64");
}

/**
 * Decrypt backup payload. Input is base64 string of { iv, tag, data }.
 */
export function decryptBackup(encryptedBase64: string, password: string): string {
  const key = deriveKey(password);
  const raw = JSON.parse(Buffer.from(encryptedBase64, "base64").toString("utf8"));
  const iv = Buffer.from(raw.iv, "base64");
  const tag = Buffer.from(raw.tag, "base64");
  const data = Buffer.from(raw.data, "base64");
  const decipher = crypto.createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(tag);
  return decipher.update(data) + decipher.final("utf8");
}
