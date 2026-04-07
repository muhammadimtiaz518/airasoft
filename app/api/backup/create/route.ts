import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import archiver from "archiver";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getPayloadFromRequest } from "@/lib/auth";
import { encryptBackup } from "@/lib/backup-crypto";

export const dynamic = "force-dynamic";

const BACKUPS_DIR = path.join(process.cwd(), "backups");

/**
 * POST /api/backup/create
 * Creates a JSON backup. Non-blocking - runs async to avoid interrupting POS.
 * Tables: users, products, imeiStock (inventory+imeis), sales, customers,
 * khataCustomers, khataTransactions, suppliers, supplierLedger (LedgerEntry SUPPLIER).
 */
export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const password = typeof body.password === "string" ? body.password.trim() : undefined;

    const dateStr = new Date().toISOString().slice(0, 10);
    const createdAt = new Date().toISOString();

    const [
      users,
      products,
      productVariants,
      inventoryItems,
      imeis,
      sales,
      saleLines,
      accessorySaleLines,
      customers,
      khataCustomers,
      khataTransactions,
      suppliers,
      supplierLedger,
      shop,
      brands,
      categories,
      settings,
    ] = await Promise.all([
      prisma.user.findMany({
        where: { shopId },
        select: {
          id: true,
          username: true,
          password: true,
          name: true,
          phone: true,
          email: true,
          role: true,
          status: true,
          shopId: true,
          monthlySalary: true,
          dailyAllowance: true,
        },
      }),
      prisma.product.findMany({ where: { shopId } }),
      prisma.productVariant.findMany({
        where: { product: { shopId } },
        include: { product: { select: { id: true, shopId: true } } },
      }),
      prisma.inventoryItem.findMany({
        where: { shopId },
        include: { variant: { select: { id: true, sku: true } } },
      }),
      prisma.iMEI.findMany({
        include: {
          purchaseItem: {
            select: { id: true, purchaseId: true, variantId: true },
          },
        },
      }),
      prisma.sale.findMany({
        where: { shopId },
        include: {
          customer: { select: { id: true, name: true } },
          lines: true,
          accessoryLines: true,
        },
        orderBy: { date: "desc" },
        take: 50000,
      }),
      prisma.saleLine.findMany({
        where: { sale: { shopId } },
        include: { variant: { select: { id: true } } },
      }),
      prisma.accessorySaleLine.findMany({
        where: { sale: { shopId } },
      }),
      prisma.customer.findMany({ where: { shopId } }),
      prisma.khataCustomer.findMany({ where: { shopId } }),
      prisma.khataTransaction.findMany({
        where: { customer: { shopId } },
        include: { customer: { select: { id: true } } },
      }),
      prisma.supplier.findMany({ where: { shopId } }),
      prisma.ledgerEntry.findMany({
        where: { shopId, partyType: "SUPPLIER" },
      }),
      prisma.shop.findUnique({
        where: { id: shopId },
        select: { id: true, name: true, city: true },
      }),
      prisma.brand.findMany({ where: { shopId } }),
      prisma.category.findMany({ where: { shopId } }),
      prisma.systemSettings.findMany({ where: { shopId } }),
    ]);

    const backup = {
      version: 2,
      createdAt,
      shopId,
      shop: shop ?? { id: shopId, name: "", city: null },
      users,
      products,
      productVariants,
      imeiStock: { inventoryItems, imeis },
      sales,
      saleLines,
      accessorySaleLines,
      customers,
      khataCustomers,
      khataTransactions,
      suppliers,
      supplierLedger,
      brands,
      categories,
      settings,
    };

    const filename = `airasoft-backup-${dateStr}.json`;
    const zipFilename = `airasoft-backup-${dateStr}.zip`;
    const saveToDisk = request.nextUrl.searchParams.get("save") === "1";
    const asZip = request.nextUrl.searchParams.get("zip") === "1";

    if (saveToDisk) {
      try {
        await fs.mkdir(BACKUPS_DIR, { recursive: true });
        const timeStr = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
        const diskName = `airasoft-backup-shop${shopId}-${dateStr}-${timeStr}.json`;
        await fs.writeFile(
          path.join(BACKUPS_DIR, diskName),
          JSON.stringify(backup, null, 2),
          "utf-8"
        );
      } catch (e) {
        console.warn("[Backup Create] Failed to save to disk:", e);
      }
    }

    if (asZip) {
      const chunks: Buffer[] = [];
      const archive = archiver("zip", { zlib: { level: 6 } });
      archive.on("data", (chunk: Buffer) => chunks.push(chunk));
      const done = new Promise<void>((resolve, reject) => {
        archive.on("end", resolve);
        archive.on("error", reject);
      });
      archive.append(JSON.stringify(backup, null, 2), { name: filename });
      archive.finalize();
      await done;
      const zipBuffer = Buffer.concat(chunks);
      return new NextResponse(zipBuffer, {
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="${zipFilename}"`,
        },
      });
    }

    const response: Record<string, unknown> = {
      ...backup,
      _filename: filename,
    };
    if (password) {
      response._encrypted = encryptBackup(JSON.stringify(backup, null, 2), password);
      response._encryptedFilename = `airasoft-backup-${dateStr}.enc.json`;
    }
    return NextResponse.json(response);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Backup Create]", error);
    return NextResponse.json(
      { error: "Failed to create backup" },
      { status: 500 }
    );
  }
}
