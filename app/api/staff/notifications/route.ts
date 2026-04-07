import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getStaffControls } from "@/lib/staff-controls";
import { emitShopDashboardUpdate } from "@/lib/socket-io-server";

// GET /api/staff/notifications - List notifications (staff: own, admin: by staffId)
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const controls = await getStaffControls(shopId);
    if (!controls.enableNotifications) {
      return NextResponse.json([]);
    }

    const { searchParams } = new URL(request.url);
    const staffIdParam = searchParams.get("staffId");
    const unreadOnly = searchParams.get("unreadOnly") === "true";
    const isAdmin = isOwnerOrManager(payload.role);
    const staffId = isAdmin && staffIdParam ? parseInt(staffIdParam, 10) : payload.userId;

    const where: { staffId: number; read?: boolean } = { staffId };
    if (unreadOnly) where.read = false;

    const notifications = await prisma.staffNotification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return NextResponse.json(notifications);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Staff Notifications GET]", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

// POST /api/staff/notifications - Create notification (admin or system)
export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const controls = await getStaffControls(shopId);
    if (!controls.enableNotifications) {
      return NextResponse.json({ error: "Notifications disabled" }, { status: 403 });
    }

    const body = await request.json();
    const { staffId, type, title, message, link } = body;

    if (!staffId || !type || !title || !message) {
      return NextResponse.json({ error: "staffId, type, title, message required" }, { status: 400 });
    }

    const isAdmin = isOwnerOrManager(payload.role);
    if (!isAdmin && payload.userId !== staffId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const user = await prisma.user.findFirst({
      where: { id: staffId, shopId },
    });
    if (!user) {
      return NextResponse.json({ error: "Staff not found" }, { status: 404 });
    }

    const notification = await prisma.staffNotification.create({
      data: {
        staffId,
        type: String(type),
        title: String(title),
        message: String(message),
        link: link ? String(link) : null,
      },
    });

    emitShopDashboardUpdate(shopId, { type: "NOTIFICATION", data: notification });

    return NextResponse.json(notification);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Staff Notifications POST]", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

// PATCH /api/staff/notifications?id= - Mark as read
export async function PATCH(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "id required" }, { status: 400 });
    }

    const notification = await prisma.staffNotification.findFirst({
      where: { id: parseInt(id, 10), staffId: payload.userId },
      include: { staff: { select: { shopId: true } } },
    });
    if (!notification || notification.staff.shopId !== shopId) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    await prisma.staffNotification.update({
      where: { id: parseInt(id, 10) },
      data: { read: true },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Staff Notifications PATCH]", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
