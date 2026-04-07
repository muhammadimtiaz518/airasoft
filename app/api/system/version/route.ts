import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { AIRASOFT_VERSION } from "@/config/version";
import { requireUpdateAdmin } from "@/lib/staff-security";

export const dynamic = "force-dynamic";

/** Semver compare: 1 if a > b, -1 if a < b, 0 if equal */
function compareVersions(a: string, b: string): number {
  const pa = a.replace(/^v/, "").split(".").map(Number);
  const pb = b.replace(/^v/, "").split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const na = pa[i] ?? 0;
    const nb = pb[i] ?? 0;
    if (na > nb) return 1;
    if (na < nb) return -1;
  }
  return 0;
}

const getAppRoot = () => process.env.AIRASOFT_APP_DIR || process.cwd();

function getCurrentVersionFromConfig(): string {
  try {
    const configPath = path.join(getAppRoot(), "config", "version.json");
    if (fs.existsSync(configPath)) {
      const data = JSON.parse(fs.readFileSync(configPath, "utf8"));
      if (data?.version && typeof data.version === "string") return data.version.trim();
    }
  } catch {
    // ignore
  }
  return AIRASOFT_VERSION;
}

/**
 * GET /api/system/version
 * Admin-only. Returns server version and update metadata.
 * Response: { version, downloadUrl, notes, currentVersion, updateAvailable, checksum? }
 * Env: AIRASOFT_LATEST_VERSION, AIRASOFT_UPDATE_DOWNLOAD_URL, AIRASOFT_RELEASE_NOTES, AIRASOFT_UPDATE_CHECKSUM (optional SHA-256).
 */
export async function GET(request: NextRequest) {
  try {
    await requireUpdateAdmin(request);
  } catch (e) {
    const msg = (e as Error).message;
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN_UPDATE_ADMIN_ONLY") return NextResponse.json({ error: "Only admins can check for updates" }, { status: 403 });
    throw e;
  }

  const currentVersion = getCurrentVersionFromConfig();
  const latestVersion = process.env.AIRASOFT_LATEST_VERSION?.trim() || currentVersion;
  const downloadUrl = process.env.AIRASOFT_UPDATE_DOWNLOAD_URL?.trim() || "/updates/airasoft-update.zip";
  const notes = process.env.AIRASOFT_RELEASE_NOTES?.trim() || "Bug fixes and performance improvements.";
  const checksum = process.env.AIRASOFT_UPDATE_CHECKSUM?.trim() || null;
  const updateAvailable = compareVersions(latestVersion, currentVersion) > 0;

  return NextResponse.json({
    version: latestVersion,
    downloadUrl,
    notes,
    currentVersion,
    updateAvailable,
    checksum,
    build: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
    env: process.env.NODE_ENV ?? "development",
  });
}
