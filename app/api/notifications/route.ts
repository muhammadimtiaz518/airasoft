import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

const LOW_STOCK_THRESHOLD = 3;
const DEAD_STOCK_DAYS = 90;
const LOW_PROFIT_MARGIN_PERCENT = 5;

export type Notification = {
  id: string;
  type: "low_stock" | "dead_stock" | "stock_mismatch" | "low_profit_sale";
  title: string;
  message: string;
  severity: "info" | "warning" | "error";
  createdAt: string;
};

/**
 * GET /api/notifications
 * Returns alerts: low stock, dead stock, stock mismatch, low profit sale.
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const deadStockCutoff = new Date(today);
    deadStockCutoff.setDate(deadStockCutoff.getDate() - DEAD_STOCK_DAYS);
    const auditSince = new Date(today);
    auditSince.setDate(auditSince.getDate() - 7);

    const notifications: Notification[] = [];

    // Low stock
    const inventoryByVariant = await prisma.inventoryItem.groupBy({
      by: ["variantId"],
      where: { shopId, status: "IN_STOCK" },
      _count: { id: true },
    });
    const variantIds = inventoryByVariant.map((x) => x.variantId);
    const variants = await prisma.productVariant.findMany({
      where: { id: { in: variantIds } },
      select: { id: true, sku: true, product: { select: { name: true } } },
    });
    const variantMap = new Map(variants.map((v) => [v.id, `${v.product.name} — ${v.sku}`]));
    for (const g of inventoryByVariant) {
      if (g._count.id < LOW_STOCK_THRESHOLD) {
        const name = variantMap.get(g.variantId) ?? `Variant #${g.variantId}`;
        notifications.push({
          id: `low-stock-${g.variantId}`,
          type: "low_stock",
          title: "Low Stock",
          message: `${name} (${g._count.id} left)`,
          severity: "warning",
          createdAt: new Date().toISOString(),
        });
      }
    }

    // Dead stock (no sale in 90+ days)
    const soldVariants = await prisma.saleLine.groupBy({
      by: ["variantId"],
      where: {
        isReturned: false,
        sale: { shopId, date: { gte: deadStockCutoff } },
      },
    });
    const soldVariantIds = new Set(soldVariants.map((s) => s.variantId));
    for (const g of inventoryByVariant) {
      if (!soldVariantIds.has(g.variantId) && g._count.id > 0) {
        const name = variantMap.get(g.variantId) ?? `Variant #${g.variantId}`;
        notifications.push({
          id: `dead-stock-${g.variantId}`,
          type: "dead_stock",
          title: "Dead Stock",
          message: `${name} — no sales in ${DEAD_STOCK_DAYS}+ days`,
          severity: "info",
          createdAt: new Date().toISOString(),
        });
      }
    }

    // Stock mismatch (audit with missing items)
    const auditMissingCount = await prisma.stockAuditRecord.count({
      where: {
        shopId,
        missingCount: { gt: 0 },
        createdAt: { gte: auditSince },
      },
    });
    if (auditMissingCount > 0) {
      notifications.push({
        id: "stock-mismatch",
        type: "stock_mismatch",
        title: "Stock Mismatch",
        message: "Audit report shows missing items — review required",
        severity: "error",
        createdAt: new Date().toISOString(),
      });
    }

    // Low profit sale (today)
    const lowProfitLines = await prisma.saleLine.findMany({
      where: {
        isReturned: false,
        sale: { shopId, date: { gte: today, lt: tomorrow } },
        costPrice: { gt: 0 },
      },
      include: {
        variant: { select: { sku: true, product: { select: { name: true } } } },
      },
    });
    for (const line of lowProfitLines) {
      const profit = line.salePrice - line.costPrice;
      const margin = line.costPrice > 0 ? (profit / line.costPrice) * 100 : 0;
      if (margin < LOW_PROFIT_MARGIN_PERCENT && margin >= 0) {
        const name = `${line.variant.product.name} — ${line.variant.sku}`;
        notifications.push({
          id: `low-profit-${line.id}`,
          type: "low_profit_sale",
          title: "Low Profit Sale",
          message: `${name} — ${margin.toFixed(1)}% margin`,
          severity: "warning",
          createdAt: new Date().toISOString(),
        });
      }
      if (profit < 0) {
        const name = `${line.variant.product.name} — ${line.variant.sku}`;
        notifications.push({
          id: `negative-profit-${line.id}`,
          type: "low_profit_sale",
          title: "Negative Profit",
          message: `${name} — loss of ${Math.abs(profit).toFixed(0)}`,
          severity: "error",
          createdAt: new Date().toISOString(),
        });
      }
    }

    return NextResponse.json({ notifications });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Notifications]", error);
    return NextResponse.json(
      { error: "Failed to fetch notifications" },
      { status: 500 }
    );
  }
}
