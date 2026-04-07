import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwnerOrManager } from "@/lib/staff-permissions";

// PATCH /api/staff/tasks/[id] - update task status (staff completes)
export const dynamic = "force-dynamic";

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

    const task = await prisma.staffTask.findFirst({
      where: { id, shopId },
    });

    if (!task) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    if (!isOwnerOrManager(payload.role) && task.staffId !== payload.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { status } = body;

    const validStatus = ["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"];
    if (!status || !validStatus.includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    const updates: { status: string; completedAt?: Date } = { status };
    if (status === "COMPLETED") {
      updates.completedAt = new Date();
    }

    const updated = await prisma.staffTask.update({
      where: { id },
      data: updates,
      include: { staff: { select: { id: true, username: true, name: true } } },
    });

    return NextResponse.json(updated);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Staff Task PATCH]", error);
    return NextResponse.json({ error: "Failed to update task" }, { status: 500 });
  }
}
