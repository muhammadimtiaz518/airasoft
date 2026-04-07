import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPayloadFromRequest, getShopIdFromRequest } from "@/lib/auth";
import {
  isSubscriptionExpired,
  daysUntilExpiry,
  SUBSCRIPTION_EXPIRED_MESSAGE,
} from "@/lib/subscription";

export const dynamic = "force-dynamic";

/**
 * GET /api/subscription/status
 * Returns subscription validity for the current user's shop.
 * Used by dashboard/POS to show expiry warning or block access.
 */
export async function GET(request: NextRequest) {
  const payload = await getPayloadFromRequest(request);
  if (!payload) {
    return NextResponse.json({ valid: false, message: "Not authenticated" }, { status: 401 });
  }

  if (payload.role === "SUPER_ADMIN") {
    return NextResponse.json({ valid: true, isAdmin: true });
  }

  let shopId = await getShopIdFromRequest(request) ?? payload.shopId;
  const shop = await prisma.shop.findUnique({
    where: { id: shopId },
    select: {
      id: true,
      subscriptionEndDate: true,
      subscriptionStatus: true,
      subscriptionStartDate: true,
      isDemo: true,
    },
  });

  if (!shop) {
    return NextResponse.json({ valid: false, message: "Shop not found" }, { status: 404 });
  }

  if (shop.isDemo) {
    return NextResponse.json({
      valid: true,
      endDate: null,
      startDate: shop.subscriptionStartDate,
      status: "ACTIVE",
      daysRemaining: null,
      warning: false,
      isDemo: true,
    });
  }

  const expired = isSubscriptionExpired(shop);
  const days = daysUntilExpiry(shop);

  if (expired) {
    return NextResponse.json({
      valid: false,
      message: SUBSCRIPTION_EXPIRED_MESSAGE,
      endDate: shop.subscriptionEndDate,
      status: shop.subscriptionStatus,
    });
  }

  return NextResponse.json({
    valid: true,
    endDate: shop.subscriptionEndDate,
    startDate: shop.subscriptionStartDate,
    status: shop.subscriptionStatus ?? "ACTIVE",
    daysRemaining: days,
    warning: days != null && days <= 7 && days >= 0,
  });
}
