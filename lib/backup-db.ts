/**
 * SQLite database backup: copy database.db to backups dir, prune, integrity check.
 * Used when AIRASOFT_DESKTOP=1 and DATABASE_URL is file:...
 */

import { promises as fs } from "fs";
import path from "path";

const BACKUPS_DIR = path.join(process.env.AIRASOFT_APP_DIR || process.cwd(), "backups");
const SQLITE_HEADER = Buffer.from("SQLite format 3\0", "utf8");
const MAX_DB_BACKUPS = 30;

/**
 * Resolve absolute path to the SQLite database file from DATABASE_URL.
 */
export function getDbPath(): string | null {
  const url = process.env.DATABASE_URL;
  if (!url || typeof url !== "string" || !url.startsWith("file:")) return null;
  const filePath = url.replace(/^file:/i, "").trim();
  if (!filePath) return null;
  return path.isAbsolute(filePath) ? filePath : path.join(process.cwd(), filePath);
}

export function isDesktopSqlite(): boolean {
  return process.env.AIRASOFT_DESKTOP === "1" && !!getDbPath();
}

/**
 * Format: backup-YYYY-MM-DD-HHMM.db
 */
export function formatDbBackupFilename(): string {
  const d = new Date();
  const Y = d.getFullYear();
  const M = String(d.getMonth() + 1).padStart(2, "0");
  const D = String(d.getDate()).padStart(2, "0");
  const h = String(d.getHours()).padStart(2, "0");
  const m = String(d.getMinutes()).padStart(2, "0");
  return `backup-${Y}-${M}-${D}-${h}${m}.db`;
}

/**
 * Copy current database to backups dir and prune to keep last MAX_DB_BACKUPS.
 */
export async function copyDatabaseToBackups(): Promise<{ filename: string; path: string } | { error: string }> {
  const dbPath = getDbPath();
  if (!dbPath) return { error: "SQLite database path not configured" };
  try {
    await fs.access(dbPath);
  } catch {
    return { error: "Database file not found" };
  }

  await fs.mkdir(BACKUPS_DIR, { recursive: true });
  const filename = formatDbBackupFilename();
  const destPath = path.join(BACKUPS_DIR, filename);
  await fs.copyFile(dbPath, destPath);
  await pruneDbBackups();
  return { filename, path: destPath };
}

/**
 * Keep only the last MAX_DB_BACKUPS .db files in BACKUPS_DIR.
 */
export async function pruneDbBackups(): Promise<void> {
  let entries: { name: string; mtime: number }[] = [];
  try {
    const files = await fs.readdir(BACKUPS_DIR);
    for (const f of files) {
      if (!f.endsWith(".db") || !f.startsWith("backup-")) continue;
      const filepath = path.join(BACKUPS_DIR, f);
      const stat = await fs.stat(filepath);
      if (stat.isFile()) entries.push({ name: f, mtime: stat.mtimeMs });
    }
  } catch {
    return;
  }
  entries.sort((a, b) => b.mtime - a.mtime);
  for (let i = MAX_DB_BACKUPS; i < entries.length; i++) {
    try {
      await fs.unlink(path.join(BACKUPS_DIR, entries[i].name));
    } catch {
      // ignore
    }
  }
}

/**
 * Verify file is a valid SQLite database (plain header) or encrypted (SQLCipher/multiple-ciphers).
 * Encrypted DBs do not start with "SQLite format 3"; we accept non-empty .db files in desktop mode.
 */
export async function isSqliteFileValid(filePath: string): Promise<boolean> {
  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile() || stat.size < 100) return false;
    const fd = await fs.open(filePath, "r");
    const buf = Buffer.alloc(16);
    await fd.read(buf, 0, 16, 0);
    await fd.close();
    if (buf.subarray(0, SQLITE_HEADER.length).equals(SQLITE_HEADER)) return true;
    if (process.env.AIRASOFT_DESKTOP === "1") {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Create a safety backup before restore: pre-restore-backup-YYYY-MM-DD.db
 */
export function formatPreRestoreFilename(): string {
  const d = new Date();
  const Y = d.getFullYear();
  const M = String(d.getMonth() + 1).padStart(2, "0");
  const D = String(d.getDate()).padStart(2, "0");
  return `pre-restore-backup-${Y}-${M}-${D}.db`;
}

/**
 * Create pre-restore backup of current database, then replace it with the backup file.
 * Caller must ensure backupPath is valid (isSqliteFileValid).
 */
export async function restoreDbBackup(backupFilename: string): Promise<{ ok: true } | { error: string }> {
  const dbPath = getDbPath();
  if (!dbPath) return { error: "SQLite database path not configured" };
  const backupPath = path.join(BACKUPS_DIR, backupFilename);
  if (!backupPath.startsWith(BACKUPS_DIR) || !backupFilename.endsWith(".db")) {
    return { error: "Invalid backup filename" };
  }
  try {
    await fs.access(backupPath);
  } catch {
    return { error: "Backup file not found" };
  }

  const valid = await isSqliteFileValid(backupPath);
  if (!valid) return { error: "Backup file is invalid or corrupted." };

  await fs.mkdir(BACKUPS_DIR, { recursive: true });
  const preName = formatPreRestoreFilename();
  const prePath = path.join(BACKUPS_DIR, preName);
  try {
    await fs.access(dbPath);
    await fs.copyFile(dbPath, prePath);
  } catch (e) {
    // If current db doesn't exist, pre-restore backup is optional; continue
  }

  await fs.copyFile(backupPath, dbPath);
  return { ok: true };
}
