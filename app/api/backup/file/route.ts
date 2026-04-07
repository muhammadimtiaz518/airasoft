import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { requireShopId } from "@/lib/shop-context";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getPayloadFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

const BACKUPS_DIR = path.join(process.cwd(), "backups");

function safeFilename(name: string): boolean {
  if (name.includes("..") || name.includes("/") || name.includes("\\")) return false;
  return (
    (name.endsWith(".json") && name.startsWith("airasoft-backup")) ||
    (name.endsWith(".db") && (name.startsWith("backup-") || name.startsWith("pre-restore-backup-")))
  );
}

/**
 * GET /api/backup/file?name=xxx
 * Download a backup file from /backups.
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const name = request.nextUrl.searchParams.get("name");
    if (!name || !safeFilename(name)) {
      return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
    }

    const filepath = path.join(BACKUPS_DIR, name);
    const isDb = name.endsWith(".db");
    const content = await fs.readFile(filepath, isDb ? undefined : "utf-8");

    return new NextResponse(content as BodyInit, {
      headers: {
        "Content-Type": isDb ? "application/x-sqlite3" : "application/json",
        "Content-Disposition": `attachment; filename="${name}"`,
      },
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    console.error("[Backup File GET]", error);
    return NextResponse.json(
      { error: "Failed to download backup" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/backup/file?name=xxx
 * Delete a backup file from /backups.
 */
export async function DELETE(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { blockIfDemoWrites } = await import("@/lib/demo-shop-restrictions");
    const demoBlock = await blockIfDemoWrites(shopId, payload);
    if (demoBlock) return demoBlock;

    const name = request.nextUrl.searchParams.get("name");
    if (!name || !safeFilename(name)) {
      return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
    }

    const filepath = path.join(BACKUPS_DIR, name);
    await fs.unlink(filepath);

    return NextResponse.json({ success: true, message: "Backup deleted" });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    console.error("[Backup File DELETE]", error);
    return NextResponse.json(
      { error: "Failed to delete backup" },
      { status: 500 }
    );
  }
}
