/**
 * License verification for Electron main process (plain Node, no TS).
 * - Strong device fingerprint: SHA256(machineId + cpu + os + mac)
 * - Read and decrypt license.dat, verify device + expiry.
 * Used before starting the standalone server.
 */

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const os = require("os");

const ALGO = "aes-256-gcm";
const KEY_LEN = 32;
const IV_LEN = 16;
const TAG_LEN = 16;
const SALT = "airasoft-license-v1";
const HMAC_SECRET = process.env.LICENSE_HMAC_SECRET || "airasoft-license-hmac-change-in-production";

function getMachineId() {
  try {
    const platform = process.platform;
    if (platform === "win32") {
      try {
        const { execSync } = require("child_process");
        const out = execSync("wmic csproduct get uuid", { encoding: "utf8", windowsHide: true });
        const uuid = out.split("\n")[1]?.trim();
        if (uuid) return uuid;
      } catch (_) {}
    }
    if (platform === "darwin") {
      try {
        const { execSync } = require("child_process");
        const out = execSync("ioreg -rd1 -c IOPlatformExpertDevice | grep IOPlatformUUID", {
          encoding: "utf8",
          maxBuffer: 1024,
        });
        const m = out.match(/IOPlatformUUID\s*=\s*"([^"]+)"/);
        if (m && m[1]) return m[1];
      } catch (_) {}
    }
    if (platform === "linux") {
      try {
        const mid = fs.readFileSync("/etc/machine-id", "utf8").trim();
        if (mid) return mid;
      } catch (_) {}
    }
  } catch (_) {}
  return os.hostname();
}

function getCpuId() {
  try {
    const cpus = os.cpus();
    if (cpus && cpus.length) {
      return (cpus[0].model || "").trim() + "-" + (cpus[0].speed || 0) + "-" + cpus.length;
    }
  } catch (_) {}
  return os.arch();
}

function getMacAddresses() {
  try {
    const ifaces = os.networkInterfaces();
    const macs = [];
    for (const name of Object.keys(ifaces)) {
      const list = ifaces[name];
      if (!Array.isArray(list)) continue;
      for (const iface of list) {
        if (iface.internal || !iface.mac || iface.mac === "00:00:00:00:00:00") continue;
        macs.push(iface.mac);
      }
    }
    macs.sort();
    return macs.length ? macs.join("|") : "no-mac";
  } catch (_) {}
  return "no-mac";
}

/**
 * Strong device fingerprint for license binding.
 */
function getDeviceId() {
  const machineId = getMachineId();
  const cpu = getCpuId();
  const platform = os.platform();
  const mac = getMacAddresses();
  const raw = [machineId, cpu, platform, mac].join("\n");
  return crypto.createHash("sha256").update(raw, "utf8").digest("hex");
}

function deriveKey(deviceId) {
  return crypto.pbkdf2Sync(HMAC_SECRET, SALT + deviceId, 100000, KEY_LEN, "sha256");
}

function signPayload(payload) {
  return crypto.createHmac("sha256", HMAC_SECRET).update(payload).digest("hex");
}

function verifySignature(payload, signature) {
  const expected = signPayload(payload);
  try {
    return crypto.timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(expected, "hex"));
  } catch (_) {
    return false;
  }
}

/**
 * Read and verify license.dat. Returns { ok: true, data } or { ok: false, error }.
 * data includes: licenseKey, deviceId, expiryDate, shopId, shopName, databaseEncryptionKey, activationDate, lastKnownTime.
 */
function readAndVerifyLicense(licenseFilePath) {
  if (!licenseFilePath || !fs.existsSync(licenseFilePath)) {
    return { ok: false, error: "missing" };
  }
  const currentDeviceId = getDeviceId();
  try {
    const blob = JSON.parse(fs.readFileSync(licenseFilePath, "utf8"));
    if (blob.v !== 2 && blob.v !== 3) return { ok: false, error: "invalid" };
    if (!blob.deviceId || !blob.iv || !blob.data || !blob.sig) {
      return { ok: false, error: "invalid" };
    }
    const sigPayload = blob.deviceId + blob.iv + blob.data;
    if (!verifySignature(sigPayload, blob.sig)) {
      return { ok: false, error: "tampered" };
    }
    if (blob.deviceId !== currentDeviceId) {
      return { ok: false, error: "device_mismatch" };
    }
    const key = deriveKey(blob.deviceId);
    const iv = Buffer.from(blob.iv, "base64");
    const encrypted = Buffer.from(blob.data, "base64");
    const tag = encrypted.subarray(encrypted.length - TAG_LEN);
    const ciphertext = encrypted.subarray(0, encrypted.length - TAG_LEN);
    const decipher = crypto.createDecipheriv(ALGO, key, iv);
    decipher.setAuthTag(tag);
    const payload = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
    const data = JSON.parse(payload);

    if (data.expiryDate) {
      const exp = new Date(data.expiryDate);
      exp.setHours(0, 0, 0, 0);
      if (exp < new Date()) {
        return { ok: false, error: "expired" };
      }
    }

    if (data.lastKnownTime) {
      const last = new Date(data.lastKnownTime).getTime();
      const now = Date.now();
      if (now < last - 60000) {
        return { ok: false, error: "clock_rollback" };
      }
    }

    return { ok: true, data };
  } catch (_) {
    return { ok: false, error: "invalid" };
  }
}

module.exports = {
  getDeviceId,
  readAndVerifyLicense,
};
