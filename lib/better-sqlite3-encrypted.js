/**
 * Wrapper around better-sqlite3-multiple-ciphers for Prisma when DB_KEY is set.
 * Opens the database with PRAGMA key so the file is encrypted at rest.
 * Used only when AIRASOFT_DESKTOP=1 and DB_KEY is set.
 */
const MultiCiphers = require("better-sqlite3-multiple-ciphers");

class Database extends MultiCiphers {
  constructor(path, options) {
    super(path, options);
    const key = process.env.DB_KEY;
    if (key && typeof key === "string") {
      const escaped = key.replace(/\\/g, "\\\\").replace(/'/g, "''");
      this.pragma(`key = '${escaped}'`);
    }
    this.defaultSafeIntegers(true);
  }
}

module.exports = Database;
module.exports.default = Database;
