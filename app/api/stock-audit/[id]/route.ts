import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getStaffSettings } from "@/lib/staff-settings";

// GET /api/stock-audit/[id]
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
      include: {
        staff: { select: { id: true, username: true, name: true } },
        items: {
          include: {
            variant: {
              include: { product: { select: { name: true } } },
            },
            issues: true,
          },
        },
      },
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

    return NextResponse.json(task);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Stock Audit GET id]", error);
    return NextResponse.json({ error: "Failed to fetch audit task" }, { status: 500 });
  }
}

// PATCH /api/stock-audit/[id] - update status, complete audit
export async function PATCH(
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
      include: { items: { include: { issues: true } } },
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
    const { status } = body;

    const updates: { status?: string; auditedBy?: number; auditedAt?: Date; issuesFound?: number; issuesResolved?: number } = {};

    if (status) {
      const valid = ["PENDING", "IN_PROGRESS", "COMPLETED", "PENDING_INVESTIGATION"];
      if (!valid.includes(status)) {
        return NextResponse.json({ error: "Invalid status" }, { status: 400 });
      }
      updates.status = status;

      if (status === "COMPLETED" || status === "PENDING_INVESTIGATION") {
        updates.auditedBy = payload.userId;
        updates.auditedAt = new Date();
        const totalIssues = task.items.reduce((s, i) => s + i.issues.length, 0);
        const resolvedIssues = task.items.reduce((s, i) => s + i.issues.filter((x) => x.status === "RESOLVED").length, 0);
        updates.issuesFound = totalIssues;
        updates.issuesResolved = resolvedIssues;
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No updates provided" }, { status: 400 });
    }

    const updated = await prisma.stockAuditTask.update({
      where: { id },
      data: updates,
      include: {
        staff: { select: { id: true, username: true, name: true } },
        items: { include: { variant: { include: { product: { select: { name: true } } } }, issues: true } },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Stock Audit PATCH]", error);
    return NextResponse.json({ error: "Failed to update audit task" }, { status: 500 });
  }
}
