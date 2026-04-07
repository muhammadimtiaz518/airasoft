import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import AdmZip from "adm-zip";
import { requireUpdateAdmin } from "@/lib/staff-security";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const ALLOWED_PREFIXES = ["app/", "lib/", "components/", "api/"];
const PRESERVED_DIRS = ["database", "backups", "config"];

function sha256File(filePath: string): string {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function isAllowedPath(entryName: string): boolean {
  const normalized = entryName.replace(/\\/g, "/").replace(/^\/+/, "");
  if (PRESERVED_DIRS.some((d) => normalized === d || normalized.startsWith(d + "/"))) return false;
  return ALLOWED_PREFIXES.some((p) => normalized === p || normalized.startsWith(p));
}

/**
 * POST /api/system/update/install
 * Admin-only. Downloads update zip from downloadUrl, verifies checksum (if provided),
 * extracts only into app/, lib/, components/, api/ (preserves database, backups, config),
 * updates config/version.json, then returns success. Client should restart/reload.
 */
export async function POST(request: NextRequest) {
  try {
    await requireUpdateAdmin(request);
  } catch (e) {
    const msg = (e as Error).message;
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN_UPDATE_ADMIN_ONLY") return NextResponse.json({ error: "Only admins can install updates" }, { status: 403 });
    throw e;
  }

  let body: { downloadUrl?: string; version?: string; checksum?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const downloadUrl = (body.downloadUrl ?? "").trim();
  const newVersion = (body.version ?? "").trim();
  const expectedChecksum = (body.checksum ?? process.env.AIRASOFT_UPDATE_CHECKSUM ?? "").trim();

  if (!downloadUrl || !newVersion) {
    return NextResponse.json({ error: "downloadUrl and version are required" }, { status: 400 });
  }

  const baseUrl = request.nextUrl.origin;
  const absoluteUrl = downloadUrl.startsWith("http") ? downloadUrl : `${baseUrl}${downloadUrl}`;

  const appRoot = process.env.AIRASOFT_APP_DIR || process.cwd();
  const tempDir = path.join(appRoot, "updates", "temp");
  const zipPath = path.join(tempDir, "update.zip");

  try {
    fs.mkdirSync(tempDir, { recursive: true });
  } catch (err) {
    console.error("[update/install] mkdir", err);
    return NextResponse.json({ error: "Failed to create updates directory" }, { status: 500 });
  }

  try {
    const res = await fetch(absoluteUrl, { redirect: "follow" });
    if (!res.ok) {
      return NextResponse.json({ error: `Download failed: ${res.status}` }, { status: 502 });
    }
    const arrayBuffer = await res.arrayBuffer();
    fs.writeFileSync(zipPath, Buffer.from(arrayBuffer));
  } catch (err) {
    console.error("[update/install] download", err);
    return NextResponse.json({ error: "Failed to download update" }, { status: 502 });
  }

  if (expectedChecksum) {
    const actual = sha256File(zipPath);
    if (actual.toLowerCase() !== expectedChecksum.toLowerCase()) {
      try { fs.unlinkSync(zipPath); } catch { /* ignore */ }
      return NextResponse.json({ error: "Update verification failed: checksum mismatch" }, { status: 400 });
    }
  }

  try {
    const zip = new AdmZip(zipPath);
    const entries = zip.getEntries();

    for (const entry of entries) {
      const name = entry.entryName.replace(/\\/g, "/").replace(/^\/+/, "");
      if (!name) continue;
      if (entry.isDirectory) {
        if (isAllowedPath(name)) {
          const dirPath = path.join(appRoot, name);
          fs.mkdirSync(dirPath, { recursive: true });
        }
        continue;
      }
      if (!isAllowedPath(name)) continue;
      const targetDir = path.join(appRoot, path.dirname(name));
      fs.mkdirSync(targetDir, { recursive: true });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
 (zip as any).extractEntryTo(entry, targetDir, false, true, false, path.basename(name));
    }

    const versionPath = path.join(appRoot, "config", "version.json");
    const buildDate = new Date().toISOString().slice(0, 10);
    fs.mkdirSync(path.dirname(versionPath), { recursive: true });
    fs.writeFileSync(
      versionPath,
      JSON.stringify({ version: newVersion, buildDate }, null, 2),
      "utf8"
    );
  } catch (err) {
    console.error("[update/install] extract", err);
    try { fs.unlinkSync(zipPath); } catch { /* ignore */ }
    return NextResponse.json({ error: "Failed to install update" }, { status: 500 });
  }

  try {
    fs.unlinkSync(zipPath);
  } catch {
    // ignore cleanup
  }

  return NextResponse.json({ success: true, restart: true, version: newVersion });
}
