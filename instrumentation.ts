const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const SQLITE_HEADER = Buffer.from("SQLite format 3\0", "utf8");

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.AIRASOFT_DESKTOP === "1" && process.env.DB_KEY) {
    const path = require("path");
    const fs = require("fs");
    const dbUrl = process.env.DATABASE_URL;
    const dbPath =
      dbUrl && typeof dbUrl === "string" && dbUrl.startsWith("file:")
        ? path.resolve(dbUrl.replace(/^file:\/?/i, "").replace(/\//g, path.sep))
        : null;
    if (dbPath && fs.existsSync(dbPath)) {
      try {
        const buf = fs.readFileSync(dbPath, { start: 0, end: 16 });
        if (buf.length >= 16 && buf.subarray(0, SQLITE_HEADER.length).equals(SQLITE_HEADER)) {
          const MultiCiphers = require("better-sqlite3-multiple-ciphers");
          const db = new MultiCiphers(dbPath);
          db.pragma(`rekey = '${String(process.env.DB_KEY).replace(/\\/g, "\\\\").replace(/'/g, "''")}'`);
          db.close();
        }
      } catch (_) {
        // ignore migration errors (e.g. already encrypted or locked)
      }
    }
    const Module = require("module");
    const origRequire = Module.prototype.require;
    Module.prototype.require = function (id: string) {
      if (id === "better-sqlite3") {
        return origRequire.call(this, path.join(process.cwd(), "lib", "better-sqlite3-encrypted.js"));
      }
      return origRequire.apply(this, arguments as unknown as [id: string]);
    };
  }

  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.AIRASOFT_DESKTOP === "1") {
    const { ensureDesktopDbInitialized } = await import("@/lib/prisma");
    await ensureDesktopDbInitialized();

    const { copyDatabaseToBackups, isDesktopSqlite } = await import("@/lib/backup-db");
    if (isDesktopSqlite()) {
      setInterval(async () => {
        try {
          const result = await copyDatabaseToBackups();
          if (!("error" in result)) {
            console.log("[Backup] Automatic backup completed:", result.filename);
          }
        } catch (e) {
          console.warn("[Backup] Automatic backup failed:", e);
        }
      }, TWENTY_FOUR_HOURS_MS);
    }
  }

  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      const { ensureSuperAdminUser } = await import("@/lib/ensure-super-admin");
      await ensureSuperAdminUser();
    } catch (e) {
      console.warn("[ensure-super-admin] skipped:", e);
    }
  }
}
