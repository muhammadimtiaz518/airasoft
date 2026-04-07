import { NextRequest, NextResponse } from "next/server";
import { requireShopId } from "@/lib/shop-context";
import { requireOwner } from "@/lib/staff-security";
import { restoreDbBackup, isDesktopSqlite } from "@/lib/backup-db";

export const dynamic = "force-dynamic";

/**
 * POST /api/backup/restore-db
 * Restore from a .db backup file. Creates pre-restore backup first, verifies integrity, then replaces database.
 * Owner only. Desktop/SQLite only. App should be restarted after restore.
 */
export async function POST(request: NextRequest) {
  try {
    await requireOwner(request);
    await requireShopId(request);

    if (!isDesktopSqlite()) {
      return NextResponse.json(
        { error: "Database restore is only available for desktop SQLite." },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const filename = body.filename ?? body.name;
    if (!filename || typeof filename !== "string") {
      return NextResponse.json(
        { error: "Invalid request: filename required" },
        { status: 400 }
      );
    }

    const result = await restoreDbBackup(filename.trim());
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message:
        "Restore completed. A safety backup was created before restore. Please restart the application to use the restored data.",
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((error as Error).message === "FORBIDDEN_OWNER_ONLY") {
      return NextResponse.json(
        { error: "Only owners can restore database backups" },
        { status: 403 }
      );
    }
    console.error("[Backup Restore-DB]", error);
    return NextResponse.json(
      { error: "Failed to restore database backup" },
      { status: 500 }
    );
  }
}
