#!/usr/bin/env node
/**
 * Generates prisma/init-sqlite.sql for desktop first-run DB init.
 * Run before: npm run build (so standalone gets the file).
 */
const { execSync } = require("child_process");
const path = require("path");

const root = path.join(__dirname, "..");
process.env.DATABASE_URL = process.env.DATABASE_URL || "file:./database.db";
try {
  execSync(
    `npx prisma migrate diff --from-empty --to-schema=prisma/schema-sqlite.prisma --script -o prisma/init-sqlite.sql`,
    { cwd: root, stdio: "inherit", env: { ...process.env, DATABASE_URL: "file:./database.db" } }
  );
  console.log("Generated prisma/init-sqlite.sql");
} catch (e) {
  console.error("Failed to generate init-sqlite.sql:", e.message);
  process.exit(1);
}
