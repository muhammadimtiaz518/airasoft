import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireOwner } from "@/lib/staff-security";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getStaffSettings } from "@/lib/staff-settings";
import { getStaffControls } from "@/lib/staff-controls";
import { emitShopDashboardUpdate } from "@/lib/socket-io-server";

export const dynamic = "force-dynamic";

const TASK_TYPES = ["AUDIT_NEW_STOCK", "AUDIT_USED_STOCK", "CHECK_SUPPLIER_DELIVERY", "CALL_DEALER", "OTHER"] as const;

// GET /api/staff/tasks - list tasks (owner: all/filter by staff, staff: own tasks)
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const staffId = searchParams.get("staffId");
    const status = searchParams.get("status");

    const where: { shopId: number; staffId?: number; status?: string } = { shopId };
    if (!isOwnerOrManager(payload.role)) {
      where.staffId = payload.userId;
    } else if (staffId) {
      where.staffId = parseInt(staffId, 10);
    }
    if (status && ["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"].includes(status)) {
      where.status = status;
    }

    const tasks = await prisma.staffTask.findMany({
      where,
      orderBy: [{ status: "asc" }, { dueDate: "asc" }, { createdAt: "desc" }],
      take: 100,
      include: { staff: { select: { id: true, username: true, name: true } } },
    });

    return NextResponse.json(tasks);
  } catch (e) {
    if ((e as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json([]);
  }
}

// POST /api/staff/tasks - owner creates task
export async function POST(request: NextRequest) {
  try {
    await requireOwner(request);
    const shopId = await requireShopId(request);

    const staffSettings = await getStaffSettings(shopId);
    if (!staffSettings.allowStaffTaskAssignment) {
      return NextResponse.json(
        { error: "Staff task assignment is disabled. Enable in Staff → Permissions." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { staffId, title, description, type, dueDate } = body;

    if (!staffId || !title || !type) {
      return NextResponse.json(
        { error: "staffId, title, and type are required" },
        { status: 400 }
      );
    }

    if (!TASK_TYPES.includes(type)) {
      return NextResponse.json(
        { error: `type must be one of: ${TASK_TYPES.join(", ")}` },
        { status: 400 }
      );
    }

    const staff = await prisma.user.findFirst({
      where: { id: Number(staffId), shopId },
    });
    if (!staff) {
      return NextResponse.json({ error: "Staff not found" }, { status: 404 });
    }

    const task = await prisma.staffTask.create({
      data: {
        shopId,
        staffId: staff.id,
        title: String(title).trim(),
        description: description ? String(description).trim() : null,
        type,
        dueDate: dueDate ? new Date(dueDate) : null,
        status: "PENDING",
      },
      include: { staff: { select: { id: true, username: true, name: true } } },
    });

    emitShopDashboardUpdate(shopId, { type: "TASK", data: task });

    const controls = await getStaffControls(shopId);
    if (controls.enableNotifications) {
      await prisma.staffNotification.create({
        data: {
          staffId: staff.id,
          type: "TASK_ASSIGNED",
          title: "New task assigned",
          message: String(title).trim().slice(0, 500),
          link: "/mobile/tasks",
        },
      });
      emitShopDashboardUpdate(shopId, { type: "NOTIFICATION", data: { staffId: staff.id } });
    }

    return NextResponse.json(task);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((error as Error).message === "FORBIDDEN_OWNER_ONLY") {
      return NextResponse.json(
        { error: "Only owners can assign tasks." },
        { status: 403 }
      );
    }
    console.error("[Staff Tasks POST]", error);
    return NextResponse.json({ error: "Failed to create task" }, { status: 500 });
  }
}
