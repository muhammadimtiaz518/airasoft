import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { promises as fs } from "fs";
import path from "path";

export const dynamic = "force-dynamic";

const BACKUPS_DIR = path.join(process.cwd(), "backups");
const CRON_SECRET = process.env.CRON_SECRET;

/**
 * POST /api/cron/backup
 * Triggered by external cron for daily backup. Requires CRON_SECRET.
 * Call with: Authorization: Bearer <CRON_SECRET>
 */
export async function POST(request: NextRequest) {
  try {
    const auth = request.headers.get("authorization");
    const token = auth?.startsWith("Bearer ") ? auth.slice(7) : null;
    if (!CRON_SECRET || token !== CRON_SECRET) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const shops = await prisma.shop.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
    });

    const dateStr = new Date().toISOString().slice(0, 10);
    const results: { shopId: number; ok: boolean; error?: string }[] = [];

    for (const shop of shops) {
      try {
        const [users, products, inventoryItems, imeis, sales, customers, settings] = await Promise.all([
          prisma.user.findMany({ where: { shopId: shop.id }, select: { id: true, username: true, name: true, phone: true, email: true, role: true, status: true } }),
          prisma.product.findMany({ where: { shopId: shop.id } }),
          prisma.inventoryItem.findMany({ where: { shopId: shop.id } }),
          prisma.iMEI.findMany({ include: { purchaseItem: { select: { id: true } } } }),
          prisma.sale.findMany({ where: { shopId: shop.id }, take: 50000, orderBy: { date: "desc" } }),
          prisma.customer.findMany({ where: { shopId: shop.id } }),
          prisma.systemSettings.findMany({ where: { shopId: shop.id } }),
        ]);

        const backup = {
          version: 2,
          createdAt: new Date().toISOString(),
          shopId: shop.id,
          shop: { id: shop.id, name: shop.name },
          users,
          products,
          inventoryItems,
          imeis,
          sales,
          customers,
          settings,
        };

        await fs.mkdir(BACKUPS_DIR, { recursive: true });
        const filename = `airasoft-backup-shop${shop.id}-${dateStr}.json`;
        await fs.writeFile(path.join(BACKUPS_DIR, filename), JSON.stringify(backup, null, 2), "utf-8");
        results.push({ shopId: shop.id, ok: true });
      } catch (e) {
        results.push({ shopId: shop.id, ok: false, error: (e as Error).message });
      }
    }

    return NextResponse.json({ success: true, results });
  } catch (error) {
    console.error("[Cron Backup]", error);
    return NextResponse.json({ error: "Backup failed" }, { status: 500 });
  }
}
