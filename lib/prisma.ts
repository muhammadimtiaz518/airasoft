import "server-only";

import path from "path";
import fs from "fs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

const isDesktop = process.env.AIRASOFT_DESKTOP === "1";

function createPgClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  const adapter = new PrismaPg({
    connectionString,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 300_000,
  });
  return new PrismaClient({ adapter });
}

function createSqliteClient(): PrismaClient {
  const url = process.env.DATABASE_URL || "file:./database.db";
  // Dynamic require so SQLite client and adapter are only loaded in desktop build
  const { PrismaBetterSqlite3 } = require("@prisma/adapter-better-sqlite3");
  const adapter = new PrismaBetterSqlite3({ url });
  const sqliteClientPath = path.join(process.cwd(), "app", "generated", "prisma-sqlite");
  const { PrismaClient: SqlitePrismaClient } = require(sqliteClientPath);
  return new SqlitePrismaClient({ adapter }) as unknown as PrismaClient;
}

function createPrismaClient(): PrismaClient {
  if (isDesktop) {
    return createSqliteClient();
  }
  return createPgClient();
}

export const prisma: PrismaClient = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

/**
 * Run init SQL on first launch when using desktop SQLite (empty DB file).
 * Always runs `ensureDesktopOfflineSeed` afterward so migrated-but-empty DBs get an admin.
 * Call from `instrumentation.ts` (Next bootstrap) — runs before API traffic.
 */
export async function ensureDesktopDbInitialized(): Promise<void> {
  if (!isDesktop) return;
  try {
    const initPath = path.join(process.cwd(), "init-sqlite.sql");
    let needsRawInit = false;
    try {
      const tables = await prisma.$queryRawUnsafe<{ name: string }[]>(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
      );
      needsRawInit = tables.length === 0;
    } catch {
      needsRawInit = true;
    }

    if (needsRawInit && fs.existsSync(initPath)) {
      const sql = fs.readFileSync(initPath, "utf8");
      const statements = sql
        .split(";")
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && !s.startsWith("--"));
      for (const statement of statements) {
        if (statement) await prisma.$executeRawUnsafe(statement + ";");
      }
    }

    await ensureDesktopOfflineSeed();
  } catch (e) {
    console.error("[ensureDesktopDbInitialized]", e);
  }
}

/**
 * Offline-first desktop seed: if there are no users, create default shop + owner account.
 * Idempotent: safe on every process start. Uses Prisma + bcrypt (same as auth routes).
 *
 * Schema uses string roles (no literal "admin"): OWNER = full shop admin for POS login.
 * Default credentials: username `admin`, password `admin123` — change after first login in production.
 */
export async function ensureDesktopOfflineSeed(): Promise<void> {
  if (!isDesktop) return;
  try {
    const userCount = await prisma.user.count();
    if (userCount > 0) return;

    const bcrypt = await import("bcryptjs");
    const hashedPassword = await bcrypt.hash("admin123", 10);

    let shop = await prisma.shop.findFirst({ orderBy: { id: "asc" } });
    if (!shop) {
      shop = await prisma.shop.create({
        data: { name: "My Shop", city: null, isActive: true },
      });
    }

    const existingAdmin = await prisma.user.findUnique({
      where: { username: "admin" },
    });
    if (existingAdmin) return;

    const user = await prisma.user.create({
      data: {
        username: "admin",
        password: hashedPassword,
        role: "OWNER",
        shopId: shop.id,
      },
    });

    await prisma.shop.update({
      where: { id: shop.id },
      data: { ownerId: user.id },
    });

    console.log(
      `[desktop] Offline seed: created default OWNER user "admin" (shop id=${shop.id}). Change password after first login.`
    );
  } catch (e) {
    console.error("[ensureDesktopOfflineSeed]", e);
  }
}
