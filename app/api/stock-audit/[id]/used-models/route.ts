import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getStaffSettings } from "@/lib/staff-settings";

// GET /api/stock-audit/[id]/used-models - list used phone brand+model with system stock for USED_STOCK audit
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

    if (task.auditType !== "USED_STOCK" && task.auditType !== "FULL_STOCK") {
      return NextResponse.json(
        { error: "This endpoint is for USED_STOCK or FULL_STOCK audits only" },
        { status: 400 }
      );
    }

    const usedInStock = await prisma.usedPhone.groupBy({
      by: ["brand", "model"],
      where: {
        shopId,
        status: { not: "SOLD" },
      },
      _count: { id: true },
    });

    type AuditItem = (typeof task.items)[number];
    const auditItemsByKey = new Map<string, AuditItem>(
      task.items
        .filter((i) => i.usedPhoneBrand && i.usedPhoneModel)
        .map((i) => [`${i.usedPhoneBrand}|${i.usedPhoneModel}`, i])
    );

    const result = usedInStock.map((u) => {
      const key = `${u.brand}|${u.model}`;
      const auditItem = auditItemsByKey.get(key);
      return {
        brand: u.brand,
        model: u.model,
        label: `${u.brand} ${u.model}`.trim(),
        systemStock: u._count.id,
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
    console.error("[Stock Audit Used Models GET]", error);
    return NextResponse.json({ error: "Failed to fetch used models" }, { status: 500 });
  }
}
