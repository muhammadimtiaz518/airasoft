import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { requireShopId } from "@/lib/shop-context";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getPayloadFromRequest } from "@/lib/auth";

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
    const list: { name: string; date: string; size: number }[] = [];

    for (const f of files) {
      if (!f.endsWith(".json") || !f.startsWith("airasoft-backup")) continue;
      const filepath = path.join(BACKUPS_DIR, f);
      const stat = await fs.stat(filepath);
      if (!stat.isFile()) continue;
      list.push({
        name: f,
        date: stat.mtime.toISOString(),
        size: stat.size,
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
