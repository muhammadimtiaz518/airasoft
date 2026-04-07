import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getStaffControls } from "@/lib/staff-controls";

// GET /api/staff/devices - List devices (admin: by staffId, staff: own)
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const controls = await getStaffControls(shopId);
    if (!controls.enableDeviceLock) {
      return NextResponse.json([]);
    }

    const { searchParams } = new URL(request.url);
    const staffIdParam = searchParams.get("staffId");
    const isAdmin = isOwnerOrManager(payload.role);
    const staffId = isAdmin && staffIdParam ? parseInt(staffIdParam, 10) : payload.userId;

    const devices = await prisma.staffDevice.findMany({
      where: { staffId },
      orderBy: { approvedAt: "desc" },
    });

    return NextResponse.json(devices);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Staff Devices GET]", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

// POST /api/staff/devices - Approve device (admin) or register (staff first login)
export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const controls = await getStaffControls(shopId);
    if (!controls.enableDeviceLock) {
      return NextResponse.json({ error: "Device lock is disabled" }, { status: 403 });
    }

    const body = await request.json();
    const { deviceId, deviceName, staffId: targetStaffId } = body;

    if (!deviceId || typeof deviceId !== "string") {
      return NextResponse.json({ error: "deviceId required" }, { status: 400 });
    }

    const isAdmin = isOwnerOrManager(payload.role);
    const staffId = isAdmin && targetStaffId ? targetStaffId : payload.userId;

    if (isAdmin && targetStaffId) {
      // Admin approving a device for a staff
      const device = await prisma.staffDevice.upsert({
        where: {
          staffId_deviceId: { staffId, deviceId },
        },
        create: {
          staffId,
          deviceId,
          deviceName: deviceName || `Device ${deviceId.slice(0, 8)}`,
        },
        update: { deviceName: deviceName || undefined },
      });
      return NextResponse.json(device);
    }

    // Staff registering their device (auto-approve for first device, or if admin pre-approved)
    const existing = await prisma.staffDevice.findUnique({
      where: { staffId_deviceId: { staffId: payload.userId, deviceId } },
    });
    if (existing) {
      return NextResponse.json(existing);
    }
    const count = await prisma.staffDevice.count({ where: { staffId: payload.userId } });
    const device = await prisma.staffDevice.create({
      data: {
        staffId: payload.userId,
        deviceId,
        deviceName: deviceName || `Device ${deviceId.slice(0, 8)}`,
      },
    });
    return NextResponse.json(device);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Staff Devices POST]", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

// DELETE /api/staff/devices?id= - Remove device (admin only)
export async function DELETE(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { blockIfDemoWrites } = await import("@/lib/demo-shop-restrictions");
    const demoBlock = await blockIfDemoWrites(shopId, payload);
    if (demoBlock) return demoBlock;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "id required" }, { status: 400 });
    }

    await prisma.staffDevice.delete({
      where: { id: parseInt(id, 10) },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Staff Devices DELETE]", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
