/**
 * Hardware-based device fingerprint for license binding.
 * DEVICE_ID = SHA256(machineId + cpu + os + mac)
 * Used for device lock and anti-copy protection.
 */

import crypto from "crypto";
import os from "os";

function getMachineId(): string {
  try {
    const platform = process.platform;
    if (platform === "win32") {
      try {
        const { execSync } = require("child_process");
        const out = execSync("wmic csproduct get uuid", { encoding: "utf8", windowsHide: true });
        const uuid = out.split("\n")[1]?.trim();
        if (uuid) return uuid;
      } catch {
        // fallback
      }
    }
    if (platform === "darwin") {
      try {
        const { execSync } = require("child_process");
        const out = execSync("ioreg -rd1 -c IOPlatformExpertDevice | grep IOPlatformUUID", {
          encoding: "utf8",
          maxBuffer: 1024,
        });
        const m = out.match(/IOPlatformUUID\s*=\s*"([^"]+)"/);
        if (m?.[1]) return m[1];
      } catch {
        // fallback
      }
    }
    if (platform === "linux") {
      try {
        const fs = require("fs");
        const mid = fs.readFileSync("/etc/machine-id", "utf8").trim();
        if (mid) return mid;
      } catch {
        // fallback
      }
    }
  } catch {
    // ignore
  }
  return os.hostname();
}

function getCpuId(): string {
  try {
    const cpus = os.cpus();
    if (cpus?.length) {
      return (cpus[0].model?.trim() || "") + "-" + (cpus[0].speed ?? 0) + "-" + cpus.length;
    }
  } catch {
    // ignore
  }
  return os.arch();
}

function getMacAddresses(): string {
  try {
    const ifaces = os.networkInterfaces();
    const macs: string[] = [];
    for (const name of Object.keys(ifaces)) {
      const list = ifaces[name];
      if (!Array.isArray(list)) continue;
      for (const iface of list) {
        if (iface.internal || !iface.mac || iface.mac === "00:00:00:00:00:00") continue;
        macs.push(iface.mac);
      }
    }
    macs.sort();
    return macs.join("|") || "no-mac";
  } catch {
    return "no-mac";
  }
}

/**
 * Generate a unique device fingerprint.
 * Combines machineId, CPU identifier, OS platform, and MAC address(es), then SHA256.
 */
export function getDeviceFingerprint(): string {
  const machineId = getMachineId();
  const cpu = getCpuId();
  const platform = os.platform();
  const mac = getMacAddresses();
  const raw = [machineId, cpu, platform, mac].join("\n");
  return crypto.createHash("sha256").update(raw, "utf8").digest("hex");
}
