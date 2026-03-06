import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createToken, TOKEN_NAME, COOKIE_MAX_AGE } from "@/lib/auth";
import bcrypt from "bcryptjs";
import { getStaffControls } from "@/lib/staff-controls";
import { logActivity } from "@/lib/activity-logger";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, phoneOrEmail, password, deviceId, deviceName } = body;
    const identifier = (phoneOrEmail ?? username ?? "").toString().trim();

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Phone/Email and password are required" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { username: identifier },
          { username: identifier.toLowerCase() },
          { phone: identifier },
          { email: identifier },
        ],
      },
      include: { shop: true },
    });

    if (!user) {
      return NextResponse.json({ error: "Invalid phone/email or password" }, { status: 401 });
    }

    if (!user.shop.isActive) {
      return NextResponse.json({ error: "Shop is inactive" }, { status: 403 });
    }

    const valid = await bcrypt.compare(String(password), user.password);
    if (!valid) {
      return NextResponse.json({ error: "Invalid phone/email or password" }, { status: 401 });
    }

    // Device lock: if enabled, staff must login from approved device
    const controls = await getStaffControls(user.shopId);
    const isOwnerOrManager = ["OWNER", "MANAGER", "SUPER_ADMIN", "SHOP_ADMIN"].includes(user.role);
    if (controls.enableDeviceLock && !isOwnerOrManager) {
      if (!deviceId) {
        return NextResponse.json(
          { error: "Device ID required. Please refresh and try again." },
          { status: 400 }
        );
      }
      const approved = await prisma.staffDevice.findUnique({
        where: { staffId_deviceId: { staffId: user.id, deviceId: String(deviceId) } },
      });
      if (!approved) {
        const count = await prisma.staffDevice.count({ where: { staffId: user.id } });
        if (count > 0) {
          return NextResponse.json(
            { error: "Device not approved. Contact admin to approve this device." },
            { status: 403 }
          );
        }
        // First-time: auto-register device
        await prisma.staffDevice.create({
          data: {
            staffId: user.id,
            deviceId: String(deviceId),
            deviceName: deviceName || `Device ${String(deviceId).slice(0, 8)}`,
          },
        });
      }
    }

    const token = await createToken({
      userId: user.id,
      shopId: user.shopId,
      username: user.username,
      role: user.role,
    });

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    await prisma.staffAttendance.create({
      data: {
        userId: user.id,
        shopId: user.shopId,
        loginTime: now,
        date: today,
      },
    }).catch(() => {});

    await logActivity({
      userId: user.id,
      shopId: user.shopId,
      action: "LOGIN",
      module: "Settings",
      details: `User ${user.username} logged in`,
    }).catch(() => {});

    const response = NextResponse.json({
      success: true,
      shop: { id: user.shop.id, name: user.shop.name },
      role: user.role,
    });
    response.cookies.set(TOKEN_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: COOKIE_MAX_AGE,
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("[Auth Login]", error);
    return NextResponse.json({ error: "Login failed. Please try again." }, { status: 500 });
  }
}
