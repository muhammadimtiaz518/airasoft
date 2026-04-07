#!/usr/bin/env node
/**
 * Copies public and .next/static into .next/standalone for Electron packaging.
 * Run after: npm run build
 */
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const standaloneDir = path.join(root, ".next", "standalone");
const staticSrc = path.join(root, ".next", "static");
const staticDest = path.join(standaloneDir, ".next", "static");
const publicSrc = path.join(root, "public");
const publicDest = path.join(standaloneDir, "public");

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const name of fs.readdirSync(src)) {
    const s = path.join(src, name);
    const d = path.join(dest, name);
    if (fs.statSync(s).isDirectory()) {
      copyRecursive(s, d);
    } else {
      fs.copyFileSync(s, d);
    }
  }
}

if (!fs.existsSync(standaloneDir)) {
  console.error("Run 'npm run build' first. .next/standalone not found.");
  process.exit(1);
}

const serverJs = path.join(standaloneDir, "server.js");
if (!fs.existsSync(serverJs)) {
  console.error("Missing .next/standalone/server.js — next.config must use output: 'standalone'.");
  process.exit(1);
}
const nm = path.join(standaloneDir, "node_modules");
if (!fs.existsSync(nm)) {
  console.error("Missing .next/standalone/node_modules — standalone output incomplete.");
  process.exit(1);
}

if (fs.existsSync(staticSrc)) {
  fs.mkdirSync(path.dirname(staticDest), { recursive: true });
  copyRecursive(staticSrc, staticDest);
  console.log("Copied .next/static -> standalone/.next/static");
}
if (fs.existsSync(publicSrc)) {
  copyRecursive(publicSrc, publicDest);
  console.log("Copied public -> standalone/public");
}

// Desktop portable: SQLite init script and generated client
const initSqlite = path.join(root, "prisma", "init-sqlite.sql");
if (fs.existsSync(initSqlite)) {
  fs.copyFileSync(initSqlite, path.join(standaloneDir, "init-sqlite.sql"));
  console.log("Copied prisma/init-sqlite.sql -> standalone/init-sqlite.sql");
}
const generatedSqlite = path.join(root, "app", "generated", "prisma-sqlite");
const generatedDest = path.join(standaloneDir, "app", "generated", "prisma-sqlite");
if (fs.existsSync(generatedSqlite)) {
  fs.mkdirSync(path.dirname(generatedDest), { recursive: true });
  copyRecursive(generatedSqlite, generatedDest);
  console.log("Copied app/generated/prisma-sqlite -> standalone/app/generated/prisma-sqlite");
}

const libEncrypted = path.join(root, "lib", "better-sqlite3-encrypted.js");
const libDest = path.join(standaloneDir, "lib");
if (fs.existsSync(libEncrypted)) {
  fs.mkdirSync(libDest, { recursive: true });
  fs.copyFileSync(libEncrypted, path.join(libDest, "better-sqlite3-encrypted.js"));
  console.log("Copied lib/better-sqlite3-encrypted.js -> standalone/lib/");
}

console.log("Standalone folder ready for Electron.");
