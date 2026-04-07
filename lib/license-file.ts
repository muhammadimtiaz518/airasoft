/**
 * Secure read/write of license.dat for desktop POS.
 * - Encrypt payload with AES-256-GCM (key derived from app secret + deviceId)
 * - HMAC signature to detect tampering
 * Used only when AIRASOFT_DESKTOP=1 and LICENSE_FILE path is set.
 */

import crypto from "crypto";
import fs from "fs";
import path from "path";

const ALGO = "aes-256-gcm";
const KEY_LEN = 32;
const IV_LEN = 16;
const TAG_LEN = 16;
const SALT = "airasoft-license-v1";
const HMAC_SECRET = process.env.LICENSE_HMAC_SECRET || "airasoft-license-hmac-change-in-production";

export type LicenseErrorCode =
  | "missing"
  | "invalid"
  | "tampered"
  | "device_mismatch"
  | "expired"
  | "clock_rollback";

export type LicenseData = {
  licenseKey: string;
  deviceId: string;
  expiryDate: string | null;
  shopId: number;
  shopName: string;
  planId: number;
  planName: string;
  activationDate: string;
  /** AES key for SQLCipher (base64). Set on first activation. */
  databaseEncryptionKey?: string;
  /** Last known server time (ISO). Used for clock rollback detection. */
  lastKnownTime?: string;
};

function getLicenseFilePath(): string | null {
  const p = process.env.LICENSE_FILE;
  if (!p || typeof p !== "string") return null;
  return path.resolve(p);
}

function deriveKey(deviceId: string): Buffer {
  return crypto.pbkdf2Sync(
    HMAC_SECRET,
    SALT + deviceId,
    100000,
    KEY_LEN,
    "sha256"
  );
}

function signPayload(payload: string): string {
  return crypto.createHmac("sha256", HMAC_SECRET).update(payload).digest("hex");
}

function verifySignature(payload: string, signature: string): boolean {
  const expected = signPayload(payload);
  return crypto.timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(expected, "hex"));
}

/**
 * Write license data to LICENSE_FILE. Encrypts and signs.
 */
export function writeLicenseFile(data: LicenseData): { ok: boolean; error?: string } {
  return writeLicenseFileV2(data);
}

/**
 * Read and verify license file. Requires currentDeviceId (from env) to verify device lock.
 */
export function readLicenseFile(currentDeviceId: string): {
  data: LicenseData | null;
  error?: LicenseErrorCode;
} {
  return readLicenseFileV2(currentDeviceId, false);
}

/**
 * Read license file for repair: same as readLicenseFile but skips expiry and clock_rollback
 * so caller can get payload (e.g. databaseEncryptionKey) and re-write with updated data from DB.
 */
export function readLicenseFileForRepair(currentDeviceId: string): {
  data: LicenseData | null;
  error?: LicenseErrorCode;
} {
  return readLicenseFileV2(currentDeviceId, true);
}

function writeLicenseFileV2(data: LicenseData): { ok: boolean; error?: string } {
  const filePath = getLicenseFilePath();
  if (!filePath) return { ok: false, error: "LICENSE_FILE not set" };

  try {
    const toWrite: LicenseData = {
      ...data,
      lastKnownTime: new Date().toISOString(),
    };
    const payload = JSON.stringify(toWrite);
    const key = deriveKey(toWrite.deviceId);
    const iv = crypto.randomBytes(IV_LEN);
    const cipher = crypto.createCipheriv(ALGO, key, iv);
    const encrypted = Buffer.concat([
      cipher.update(payload, "utf8"),
      cipher.final(),
      cipher.getAuthTag(),
    ]);
    const blob = {
      v: 3,
      deviceId: toWrite.deviceId,
      iv: iv.toString("base64"),
      data: encrypted.toString("base64"),
    };
    const sigPayload = blob.deviceId + blob.iv + blob.data;
    const sig = signPayload(sigPayload);
    const out = JSON.stringify({ ...blob, sig });
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, out, "utf8");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Write failed" };
  }
}

function readLicenseFileV2(
  currentDeviceId: string,
  forRepair: boolean
): {
  data: LicenseData | null;
  error?: LicenseErrorCode;
} {
  const filePath = getLicenseFilePath();
  if (!filePath) return { data: null, error: "missing" };
  if (!fs.existsSync(filePath)) return { data: null, error: "missing" };

  try {
    const blob = JSON.parse(fs.readFileSync(filePath, "utf8"));
    if ((blob.v !== 2 && blob.v !== 3) || !blob.deviceId || !blob.iv || !blob.data || !blob.sig) {
      return { data: null, error: "invalid" };
    }
    const sigPayload = blob.deviceId + blob.iv + blob.data;
    if (!verifySignature(sigPayload, blob.sig)) {
      return { data: null, error: "tampered" };
    }
    if (blob.deviceId !== currentDeviceId) {
      return { data: null, error: "device_mismatch" };
    }
    const key = deriveKey(blob.deviceId);
    const iv = Buffer.from(blob.iv, "base64");
    const encrypted = Buffer.from(blob.data, "base64");
    const tag = encrypted.subarray(encrypted.length - TAG_LEN);
    const ciphertext = encrypted.subarray(0, encrypted.length - TAG_LEN);
    const decipher = crypto.createDecipheriv(ALGO, key, iv);
    decipher.setAuthTag(tag);
    const payload = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
    const data = JSON.parse(payload) as LicenseData;
    if (!forRepair) {
      if (data.expiryDate) {
        const exp = new Date(data.expiryDate);
        exp.setHours(0, 0, 0, 0);
        if (exp < new Date()) {
          return { data: null, error: "expired" };
        }
      }
      if (data.lastKnownTime) {
        const last = new Date(data.lastKnownTime).getTime();
        const now = Date.now();
        if (now < last - 60000) {
          return { data: null, error: "clock_rollback" };
        }
      }
    }
    return { data };
  } catch {
    return { data: null, error: "invalid" };
  }
}
