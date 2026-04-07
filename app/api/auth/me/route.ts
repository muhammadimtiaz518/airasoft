import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getPayloadFromRequest,
  getShopIdFromRequest,
  CURRENT_SHOP_COOKIE,
} from "@/lib/auth";
import { resolveStaffFeaturePermissions } from "@/lib/staff-feature-permissions";
import { getClientIpFromHeaders, isPrivateLanIp, isLocalhostIp } from "@/lib/lan-access";
import { touchLanSession } from "@/lib/lan-sessions";

export const dynamic = "force-dynamic";

/**
 * GET /api/auth/me
 * Returns current logged-in user info. Returns null when no session (200, not 404).
 * currentShopId = effective shop (from cookie override for owners, or user.shopId).
 * If the selected shop no longer exists, clears the invalid cookie and returns a valid fallback.
 */
export async function GET(request: NextRequest) {
  try {
  const payload = await getPayloadFromRequest(request);
  if (!payload) {
    return NextResponse.json(null);
  }
  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      username: true,
      name: true,
      role: true,
      shopId: true,
      isDemo: true,
      staffFeaturePermissions: true,
    },
  });
  if (!user) {
    return NextResponse.json(null);
  }

  let currentShopId = await getShopIdFromRequest(request);
  const effective = currentShopId ?? user.shopId;

  // Validate that the selected shop exists (handles deleted shops or stale cookies)
  const shopExists = await prisma.shop.findUnique({
    where: { id: effective },
    select: { id: true },
  });

  let needsCookieClear = false;
  let validShopId = effective;

  if (!shopExists) {
    // Fallback: try user's primary shop
    const primaryExists = await prisma.shop.findUnique({
      where: { id: user.shopId },
      select: { id: true },
    });
    if (primaryExists) {
      validShopId = user.shopId;
      needsCookieClear = currentShopId != null;
    } else {
      // Last resort: first shop the user can access (owned or assigned)
      const firstShop = await prisma.shop.findFirst({
        where: {
          OR: [{ id: user.shopId }, { ownerId: payload.userId }],
          isActive: true,
        },
        select: { id: true },
      });
      if (firstShop) {
        validShopId = firstShop.id;
        needsCookieClear = true;
      }
    }
  }

  const ip = getClientIpFromHeaders(request.headers);
  if (isPrivateLanIp(ip) && !isLocalhostIp(ip)) {
    touchLanSession(user.id, ip);
  }

  const permissions = await resolveStaffFeaturePermissions(
    validShopId,
    user.role,
    user.staffFeaturePermissions
  );

  const currentShopRow = await prisma.shop.findUnique({
    where: { id: validShopId },
    select: { isDemo: true },
  });

  const shopIsDemo = currentShopRow?.isDemo === true;
  const userIsDemo = user.isDemo === true;
  const inDemoMode = userIsDemo || shopIsDemo;

  const res = NextResponse.json({
    id: user.id,
    username: user.username,
    name: user.name,
    role: user.role,
    shopId: user.shopId,
    currentShopId: validShopId,
    /** Combined demo mode (JWT claim mirrors this at login). */
    isDemo: inDemoMode,
    userIsDemo,
    shopIsDemo,
    /** Shape aligned with common session.user.isDemo usage */
    session: {
      user: { isDemo: userIsDemo },
      isDemo: inDemoMode,
    },
    permissions,
    permissionsVersion: 1,
  });

  if (needsCookieClear) {
    res.cookies.set(CURRENT_SHOP_COOKIE, "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 0,
      path: "/",
    });
  }
  return res;
  } catch (error) {
    console.error("[GET /api/auth/me]", error);
    return NextResponse.json(
      { error: "Failed to load session" },
      { status: 500 }
    );
  }
}
