import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { emitApprovalQueueUpdate, emitApprovalResult } from "@/lib/socket-io-server";

export const dynamic = "force-dynamic";

/** PATCH /api/approval/requests/[id] — { status: "APPROVED" | "REJECTED" } */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const id = parseInt((await params).id, 10);
    if (!Number.isFinite(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const body = await request.json();
    const next = String(body.status ?? "").toUpperCase();
    if (next !== "APPROVED" && next !== "REJECTED") {
      return NextResponse.json({ error: "status must be APPROVED or REJECTED" }, { status: 400 });
    }

    const existing = await prisma.approvalRequest.findFirst({
      where: { id, shopId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    if (existing.status !== "PENDING") {
      return NextResponse.json({ error: "Request is no longer pending" }, { status: 400 });
    }

    const updated = await prisma.approvalRequest.update({
      where: { id },
      data: { status: next },
      include: { staff: { select: { id: true, name: true, username: true } } },
    });

    emitApprovalResult(updated.staffId, {
      requestId: updated.id,
      status: next,
      type: updated.type,
    });
    emitApprovalQueueUpdate(shopId, { requestId: updated.id });

    return NextResponse.json({
      id: updated.id,
      status: updated.status,
      staffId: updated.staffId,
      type: updated.type,
      value: updated.value,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[PATCH /api/approval/requests/[id]]", error);
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}
