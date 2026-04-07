import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getStaffSettings } from "@/lib/staff-settings";
import { getStaffControls } from "@/lib/staff-controls";
import { emitShopDashboardUpdate } from "@/lib/socket-io-server";

export const dynamic = "force-dynamic";

const AUDIT_TYPES = ["NEW_STOCK", "USED_STOCK", "FULL_STOCK"] as const;

// GET /api/stock-audit - list tasks (owner: all, staff: assigned to them)
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!isOwnerOrManager(payload.role)) {
      const settings = await getStaffSettings(shopId);
      if (!settings.allowStaffStockAudit) {
        return NextResponse.json(
          { error: "Staff stock audit is disabled. Contact owner." },
          { status: 403 }
        );
      }
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const date = searchParams.get("date");
    const staffId = searchParams.get("staffId");

    const where: { shopId: number; staffId?: number; status?: string; date?: Date } = { shopId };

    if (isOwnerOrManager(payload.role)) {
      if (staffId) where.staffId = parseInt(staffId, 10);
    } else {
      where.staffId = payload.userId;
    }
    if (status) where.status = status;
    if (date) where.date = new Date(date);

    const tasks = await prisma.stockAuditTask.findMany({
      where,
      include: {
        staff: { select: { id: true, username: true, name: true } },
        _count: { select: { items: true } },
      },
      orderBy: [{ date: "desc" }, { id: "desc" }],
    });

    return NextResponse.json(tasks);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Stock Audit GET]", error);
    return NextResponse.json({ error: "Failed to fetch audit tasks" }, { status: 500 });
  }
}

// POST /api/stock-audit — owner/manager creates audit task
export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { staffId, auditType, date, lockDashboard: lockRaw } = body;

    if (!staffId || !auditType || !date) {
      return NextResponse.json(
        { error: "staffId, auditType, and date are required" },
        { status: 400 }
      );
    }

    if (!AUDIT_TYPES.includes(auditType)) {
      return NextResponse.json(
        { error: "auditType must be NEW_STOCK, USED_STOCK, or FULL_STOCK" },
        { status: 400 }
      );
    }

    const staff = await prisma.user.findFirst({
      where: { id: Number(staffId), shopId },
    });
    if (!staff) {
      return NextResponse.json({ error: "Staff not found" }, { status: 404 });
    }

    const lockDashboard = Boolean(lockRaw);

    const task = await prisma.stockAuditTask.create({
      data: {
        shopId,
        staffId: staff.id,
        auditType,
        date: new Date(date),
        status: "PENDING",
        lockDashboard,
      },
      include: {
        staff: { select: { id: true, username: true, name: true } },
      },
    });

    emitShopDashboardUpdate(shopId, { type: "AUDIT", data: task });

    if (lockDashboard) {
      const controls = await getStaffControls(shopId);
      if (controls.enableNotifications) {
        await prisma.staffNotification.create({
          data: {
            staffId: staff.id,
            type: "AUDIT_ALERT",
            title: "Audit required",
            message: `Complete ${auditType.replace(/_/g, " ")} audit`,
            link: `/stock-audit/${task.id}`,
          },
        });
        emitShopDashboardUpdate(shopId, { type: "NOTIFICATION", data: { staffId: staff.id } });
      }
    }

    return NextResponse.json(task);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Stock Audit POST]", error);
    return NextResponse.json({ error: "Failed to create audit task" }, { status: 500 });
  }
}
