/**
 * App mode: LOCAL (Electron + SQLite) vs CLOUD (Next.js server + PostgreSQL).
 * - LOCAL: offline-first POS, syncs to cloud when online.
 * - CLOUD: web dashboard / API, receives sync from POS devices.
 */
export type AppMode = "local" | "cloud";

const APP_MODE = (process.env.APP_MODE ?? "cloud").toLowerCase() as AppMode;
const CLOUD_API_URL = process.env.CLOUD_API_URL ?? "";

export function getAppMode(): AppMode {
  return APP_MODE === "local" ? "local" : "cloud";
}

export function isLocal(): boolean {
  return getAppMode() === "local";
}

export function isCloud(): boolean {
  return getAppMode() === "cloud";
}

/** Base URL of the cloud API (used by Electron to push/pull). */
export function getCloudApiUrl(): string {
  return CLOUD_API_URL.replace(/\/$/, "");
}

export function isSyncEnabled(): boolean {
  return isLocal() && CLOUD_API_URL.length > 0;
}
