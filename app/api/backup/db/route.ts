import { NextRequest, NextResponse } from "next/server";
import { requireShopId } from "@/lib/shop-context";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getPayloadFromRequest } from "@/lib/auth";
import { copyDatabaseToBackups, isDesktopSqlite } from "@/lib/backup-db";

export const dynamic = "force-dynamic";

/**
 * GET /api/backup/db
 * Check if database backup is available (desktop SQLite).
 */
export async function GET(request: NextRequest) {
  try {
    await requireShopId(request);
    return NextResponse.json({ available: isDesktopSqlite() });
  } catch {
    return NextResponse.json({ available: false });
  }
}

/**
 * POST /api/backup/db
 * Create a SQLite database backup (copy database.db to backups/backup-YYYY-MM-DD-HHMM.db).
 * Desktop/SQLite only. Keeps last 30 DB backups.
 */
export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (!isDesktopSqlite()) {
      return NextResponse.json(
        { error: "Database backup is only available for desktop SQLite." },
        { status: 400 }
      );
    }

    const result = await copyDatabaseToBackups();
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      filename: result.filename,
      message: "Backup created successfully.",
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Backup DB]", error);
    return NextResponse.json(
      { error: "Failed to create database backup" },
      { status: 500 }
    );
  }
}
