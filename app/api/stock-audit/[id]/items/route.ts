import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getStaffSettings } from "@/lib/staff-settings";

export const dynamic = "force-dynamic";

const MISSING_REASONS = ["LOST", "SOLD_NOT_INVOICED", "DAMAGED", "TRANSFERRED", "DATA_ERROR"] as const;

// POST /api/stock-audit/[id]/items - create or update audit item (staff enters physical count)
export async function POST(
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

    const body = await request.json();
    const { variantId, usedPhoneBrand, usedPhoneModel, physicalStock } = body;

    if (task.auditType === "NEW_STOCK" || task.auditType === "FULL_STOCK") {
      if (!variantId) {
        return NextResponse.json({ error: "variantId is required for new stock audit" }, { status: 400 });
      }

      const systemStock = await prisma.inventoryItem.count({
        where: { shopId, variantId, status: "IN_STOCK" },
      });

      const mismatchDetected = physicalStock != null && physicalStock !== systemStock;
      const status = mismatchDetected ? "MISMATCH" : physicalStock != null ? "OK" : "PENDING";

      let item = await prisma.stockAuditItem.findFirst({
        where: { auditTaskId: id, variantId },
      });

      if (item) {
        item = await prisma.stockAuditItem.update({
          where: { id: item.id },
          data: {
            physicalStock: physicalStock != null ? Number(physicalStock) : null,
            mismatchDetected,
            status,
          },
          include: {
            variant: { include: { product: { select: { name: true } } } },
            issues: true,
          },
        });
      } else {
        item = await prisma.stockAuditItem.create({
          data: {
            auditTaskId: id,
            variantId,
            systemStock,
            physicalStock: physicalStock != null ? Number(physicalStock) : null,
            mismatchDetected,
            status,
          },
          include: {
            variant: { include: { product: { select: { name: true } } } },
            issues: true,
          },
        });
      }

      if (task.status === "PENDING") {
        await prisma.stockAuditTask.update({
          where: { id },
          data: { status: "IN_PROGRESS" },
        });
      }

      return NextResponse.json(item);
    }

    if (task.auditType === "USED_STOCK") {
      if (!usedPhoneBrand || !usedPhoneModel) {
        return NextResponse.json(
          { error: "usedPhoneBrand and usedPhoneModel are required for used stock audit" },
          { status: 400 }
        );
      }

      const systemStock = await prisma.usedPhone.count({
        where: {
          shopId,
          brand: usedPhoneBrand,
          model: usedPhoneModel,
          status: { not: "SOLD" },
        },
      });

      const mismatchDetected = physicalStock != null && physicalStock !== systemStock;
      const status = mismatchDetected ? "MISMATCH" : physicalStock != null ? "OK" : "PENDING";

      let item = await prisma.stockAuditItem.findFirst({
        where: { auditTaskId: id, usedPhoneBrand, usedPhoneModel },
      });

      if (item) {
        item = await prisma.stockAuditItem.update({
          where: { id: item.id },
          data: {
            systemStock,
            physicalStock: physicalStock != null ? Number(physicalStock) : null,
            mismatchDetected,
            status,
          },
          include: { issues: true },
        });
      } else {
        item = await prisma.stockAuditItem.create({
          data: {
            auditTaskId: id,
            usedPhoneBrand,
            usedPhoneModel,
            systemStock,
            physicalStock: physicalStock != null ? Number(physicalStock) : null,
            mismatchDetected,
            status,
          },
          include: { issues: true },
        });
      }

      if (task.status === "PENDING") {
        await prisma.stockAuditTask.update({
          where: { id },
          data: { status: "IN_PROGRESS" },
        });
      }

      return NextResponse.json(item);
    }

    return NextResponse.json({ error: "Invalid audit type" }, { status: 400 });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Stock Audit Items POST]", error);
    return NextResponse.json({ error: "Failed to save audit item" }, { status: 500 });
  }
}
