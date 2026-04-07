import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getStaffSettings } from "@/lib/staff-settings";

export const dynamic = "force-dynamic";

const MISSING_REASONS = ["LOST", "SOLD_NOT_INVOICED", "DAMAGED", "TRANSFERRED", "DATA_ERROR"] as const;

// POST /api/stock-audit/[id]/items/[itemId]/issues - add IMEI issue (missing phone with reason)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; itemId: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const id = parseInt((await params).id, 10);
    const itemId = parseInt((await params).itemId, 10);
    if (isNaN(id) || isNaN(itemId)) {
      return NextResponse.json({ error: "Invalid id or itemId" }, { status: 400 });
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

    const auditItem = await prisma.stockAuditItem.findFirst({
      where: { id: itemId, auditTaskId: id },
    });

    if (!auditItem) {
      return NextResponse.json({ error: "Audit item not found" }, { status: 404 });
    }

    const body = await request.json();
    const { imei, reason, notes } = body;

    if (!imei || !reason) {
      return NextResponse.json({ error: "imei and reason are required" }, { status: 400 });
    }

    if (!MISSING_REASONS.includes(reason)) {
      return NextResponse.json(
        { error: `reason must be one of: ${MISSING_REASONS.join(", ")}` },
        { status: 400 }
      );
    }

    const issue = await prisma.stockAuditIMEIIssue.create({
      data: {
        auditItemId: itemId,
        imei: String(imei).trim(),
        reason,
        notes: notes ? String(notes).trim() : null,
        status: "PENDING",
      },
    });

    await prisma.stockAuditItem.update({
      where: { id: itemId },
      data: { status: "PENDING_INVESTIGATION" },
    });

    return NextResponse.json(issue);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Stock Audit Issues POST]", error);
    return NextResponse.json({ error: "Failed to add IMEI issue" }, { status: 500 });
  }
}

