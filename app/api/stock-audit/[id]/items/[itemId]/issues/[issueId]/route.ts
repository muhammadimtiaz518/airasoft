import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getStaffSettings } from "@/lib/staff-settings";

// PATCH /api/stock-audit/[id]/items/[itemId]/issues/[issueId] - resolve issue
export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; itemId: string; issueId: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const id = parseInt((await params).id, 10);
    const itemId = parseInt((await params).itemId, 10);
    const issueId = parseInt((await params).issueId, 10);
    if (isNaN(id) || isNaN(itemId) || isNaN(issueId)) {
      return NextResponse.json({ error: "Invalid id, itemId, or issueId" }, { status: 400 });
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

    const issue = await prisma.stockAuditIMEIIssue.findFirst({
      where: { id: issueId, auditItemId: itemId },
    });

    if (!issue) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }

    const body = await request.json();
    const { status } = body;

    if (status === "RESOLVED") {
      await prisma.stockAuditIMEIIssue.update({
        where: { id: issueId },
        data: { status: "RESOLVED" },
      });
    }

    const updated = await prisma.stockAuditIMEIIssue.findUnique({
      where: { id: issueId },
    });

    return NextResponse.json(updated);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Stock Audit Issue PATCH]", error);
    return NextResponse.json({ error: "Failed to update issue" }, { status: 500 });
  }
}
