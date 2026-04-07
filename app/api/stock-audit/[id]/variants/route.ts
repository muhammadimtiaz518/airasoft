import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getStaffSettings } from "@/lib/staff-settings";

// GET /api/stock-audit/[id]/variants - list variants with system stock for NEW_STOCK audit
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const id = parseInt((await params).id, 10);
    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const task = await prisma.stockAuditTask.findFirst({
      where: { id, shopId },
      include: { items: true },
    });

    if (!task) {
      return NextResponse.json({ error: "Audit task not found" }, { status: 404 });
    }

    if (!isOwnerOrManager(payload.role)) {
      const settings = await getStaffSettings(shopId);
      if (!settings.allowStaffStockAudit) {
        return NextResponse.json(
          { error: "Staff stock audit is disabled. Contact owner." },
          { status: 403 }
        );
      }
      if (task.staffId !== payload.userId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    if (task.auditType !== "NEW_STOCK" && task.auditType !== "FULL_STOCK") {
      return NextResponse.json(
        { error: "This endpoint is for NEW_STOCK or FULL_STOCK audits only" },
        { status: 400 }
      );
    }

    const stockByVariant = await prisma.inventoryItem.groupBy({
      by: ["variantId"],
      where: {
        shopId,
        status: "IN_STOCK",
        variant: { product: { shopId } },
      },
      _count: { id: true },
    });

    const variantIds = stockByVariant.map((s) => s.variantId);
    const variants = await prisma.productVariant.findMany({
      where: {
        id: { in: variantIds },
        product: { shopId },
      },
      include: {
        product: { select: { name: true, trackIMEI: true } },
      },
    });

    type AuditItem = (typeof task.items)[number];
    const auditItemsByVariant = new Map<number, AuditItem>(task.items.filter((i) => i.variantId).map((i) => [i.variantId!, i]));

    const result = variants.map((v) => {
      const stock = stockByVariant.find((s) => s.variantId === v.id)?._count.id ?? 0;
      const auditItem = auditItemsByVariant.get(v.id);
      return {
        id: v.id,
        sku: v.sku,
        ram: v.ram,
        storage: v.storage,
        color: v.color,
        productName: v.product.name,
        trackIMEI: v.product.trackIMEI,
        systemStock: stock,
        physicalStock: auditItem?.physicalStock ?? null,
        mismatchDetected: auditItem?.mismatchDetected ?? false,
        status: auditItem?.status ?? "PENDING",
        auditItemId: auditItem?.id ?? null,
      };
    });

    return NextResponse.json(result);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Stock Audit Variants GET]", error);
    return NextResponse.json({ error: "Failed to fetch variants" }, { status: 500 });
  }
}
