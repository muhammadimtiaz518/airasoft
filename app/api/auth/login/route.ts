import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { computeSessionIsDemo, createToken, TOKEN_NAME, COOKIE_MAX_AGE } from "@/lib/auth";
import bcrypt from "bcryptjs";
import { getStaffControls } from "@/lib/staff-controls";
import { logActivity } from "@/lib/activity-logger";
import { isSubscriptionExpired, SUBSCRIPTION_EXPIRED_MESSAGE } from "@/lib/subscription";
import { getClientIpFromHeaders, isPrivateLanIp, isLocalhostIp, isLanStaffRole } from "@/lib/lan-access";
import { getLanStaffAccessForShop } from "@/lib/lan-settings";
import { registerLanSession } from "@/lib/lan-sessions";
import { resolveStaffFeaturePermissions } from "@/lib/staff-feature-permissions";
import { resetDemoData } from "@/lib/reset-demo-data";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { username, phoneOrEmail, password, deviceId, deviceName, shopId } = body;
    const identifier = (phoneOrEmail ?? username ?? "").toString().trim();
    const shopRaw = (shopId ?? "").toString().trim().toUpperCase();
    const shopIdNum = shopRaw.startsWith("SHOP")
      ? Number(shopRaw.replace(/^SHOP0*/, ""))
      : Number(shopRaw);

    if (!identifier || !password || !shopRaw || !Number.isFinite(shopIdNum) || shopIdNum <= 0) {
      return NextResponse.json(
        { error: "Username, password and shop ID are required" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findFirst({
      where: {
        shopId: shopIdNum,
        OR: [{ username: identifier }, { username: identifier.toLowerCase() }],
      },
      include: { shop: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found for this Shop ID." }, { status: 401 });
    }

    const valid = await bcrypt.compare(String(password), user.password);
    if (!valid) {
      return NextResponse.json({ error: "Invalid password." }, { status: 401 });
    }

    if (!user.shop) {
      return NextResponse.json({ error: "User shop not found" }, { status: 403 });
    }

    const shopStatus = user.shop.isActive ? "ACTIVE" : "PENDING";

    if (shopStatus === "PENDING") {
      const token = await createToken({
        userId: user.id,
        shopId: user.shopId,
        username: user.username,
        role: user.role,
        isDemo: computeSessionIsDemo(user, user.shop),
      });
      const permissionsPending = await resolveStaffFeaturePermissions(
        user.shopId,
        user.role,
        user.staffFeaturePermissions
      );
      const response = NextResponse.json({
        success: true,
        shop: { id: user.shop.id, name: user.shop.name },
        role: user.role,
        shopStatus: "PENDING",
        requiresActivation: true,
        token,
        permissions: permissionsPending,
        permissionsVersion: 1,
      });
      response.cookies.set(TOKEN_NAME, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: COOKIE_MAX_AGE,
        path: "/",
      });
      return response;
    }

    const ip = getClientIpFromHeaders(request.headers);
    const fromLan = isPrivateLanIp(ip) && !isLocalhostIp(ip);
    const isDemoShop = user.shop.isDemo === true;
    if (fromLan && !isDemoShop) {
      const lanOn = await getLanStaffAccessForShop(user.shopId);
      if (!lanOn) {
        return NextResponse.json(
          { error: "LAN staff access is disabled. Ask the owner to enable Staff access on the Dashboard." },
          { status: 403 }
        );
      }
      if (!isLanStaffRole(user.role)) {
        return NextResponse.json(
          {
            error:
              "Wi‑Fi sign-in is only for staff accounts (cashier, sales, technician, manager). Use the shop PC for owner login.",
          },
          { status: 403 }
        );
      }
    }

    // License check: block non-admin if shop has no valid active license (shop is ACTIVE)
    if (user.role !== "SUPER_ADMIN" && !isDemoShop) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const activeLicense = await prisma.license.findFirst({
        where: {
          shopId: user.shopId,
          status: "ACTIVE",
          activated: true,
          OR: [
            { expiryDate: null },
            { expiryDate: { gte: today } },
          ],
        },
      });
      if (!activeLicense) {
        return NextResponse.json(
          { error: SUBSCRIPTION_EXPIRED_MESSAGE },
          { status: 403 }
        );
      }
    }

    if (user.role !== "SUPER_ADMIN" && !isDemoShop) {
      if (isSubscriptionExpired(user.shop)) {
        if (user.shop.subscriptionStatus === "ACTIVE" && user.shop.subscriptionEndDate) {
          await prisma.shop.update({
            where: { id: user.shopId },
            data: { subscriptionStatus: "EXPIRED" },
          }).catch(() => {});
        }
        return NextResponse.json(
          { error: SUBSCRIPTION_EXPIRED_MESSAGE },
          { status: 403 }
        );
      }
    }

    if (isDemoShop) {
      try {
        await resetDemoData(user.shopId);
      } catch (e) {
        console.error("[Auth Login] resetDemoData", e);
        return NextResponse.json({ error: "Demo reset failed. Try again." }, { status: 500 });
      }
    }

    // Device lock: if enabled, staff must login from approved device
    const controls = await getStaffControls(user.shopId);
    const exemptFromDeviceLock = ["OWNER", "MANAGER", "SHOP_ADMIN"].includes(user.role);
    if (controls.enableDeviceLock && !exemptFromDeviceLock && !isDemoShop) {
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
      isDemo: computeSessionIsDemo(user, user.shop),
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

    const permissions = await resolveStaffFeaturePermissions(
      user.shopId,
      user.role,
      user.staffFeaturePermissions
    );

    const response = NextResponse.json({
      success: true,
      shop: { id: user.shop.id, name: user.shop.name },
      role: user.role,
      shopStatus: "ACTIVE",
      token,
      permissions,
      permissionsVersion: 1,
    });
    response.cookies.set(TOKEN_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: COOKIE_MAX_AGE,
      path: "/",
    });

    if (fromLan && isLanStaffRole(user.role)) {
      registerLanSession({
        userId: user.id,
        username: user.username,
        name: user.name ?? null,
        role: user.role,
        ip,
      });
    }

    return response;
  } catch (error) {
    console.error("[Auth Login]", error);
    return NextResponse.json({ error: "Login failed. Please try again." }, { status: 500 });
  }
}
