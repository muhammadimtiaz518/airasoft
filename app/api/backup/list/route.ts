import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { requireShopId } from "@/lib/shop-context";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getPayloadFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

const BACKUPS_DIR = path.join(process.cwd(), "backups");

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    try {
      await fs.mkdir(BACKUPS_DIR, { recursive: true });
    } catch {
      // ignore
    }

    const files = await fs.readdir(BACKUPS_DIR);
    const list: { name: string; date: string; size: number; type: "json" | "db" }[] = [];

    for (const f of files) {
      const filepath = path.join(BACKUPS_DIR, f);
      let type: "json" | "db" | null = null;
      if (f.endsWith(".json") && f.startsWith("airasoft-backup")) type = "json";
      else if (f.endsWith(".db") && (f.startsWith("backup-") || f.startsWith("pre-restore-backup-"))) type = "db";
      if (!type) continue;
      const stat = await fs.stat(filepath);
      if (!stat.isFile()) continue;
      list.push({
        name: f,
        date: stat.mtime.toISOString(),
        size: stat.size,
        type,
      });
    }

    list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return NextResponse.json({ files: list });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Backup List]", error);
    return NextResponse.json(
      { error: "Failed to list backups" },
      { status: 500 }
    );
  }
}
