import { NextResponse } from "next/server";
import { AIRASOFT_VERSION } from "@/config/version";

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

/**
 * GET /api/system/version/check
 * Returns current version, latest version (from env), update availability, and release notes.
 * Set AIRASOFT_LATEST_VERSION and optionally AIRASOFT_RELEASE_NOTES (JSON array of strings) to enable update prompts.
 */
export async function GET() {
  const currentVersion = AIRASOFT_VERSION;
  const latestVersion =
    process.env.AIRASOFT_LATEST_VERSION?.trim() || currentVersion;
  const updateAvailable =
    compareVersions(latestVersion, currentVersion) > 0;

  let releaseNotes: string[] = [];
  try {
    const notes = process.env.AIRASOFT_RELEASE_NOTES;
    if (notes) releaseNotes = JSON.parse(notes) as string[];
  } catch {
    // ignore invalid JSON
  }

  return NextResponse.json({
    currentVersion,
    latestVersion,
    updateAvailable,
    releaseNotes,
  });
}
