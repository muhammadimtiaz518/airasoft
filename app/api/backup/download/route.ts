import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getPayloadFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * GET /api/backup/download
 * Returns backup as downloadable JSON file. Filename: airasoft-backup-[date].json
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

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
    return new NextResponse(JSON.stringify(backup, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Backup Download]", error);
    return NextResponse.json(
      { error: "Failed to download backup" },
      { status: 500 }
    );
  }
}
