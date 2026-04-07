import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/admin/subscriptions/extend
 * Extend a shop's subscription end date. Admin only.
 * Body: { shopId, newEndDate } (ISO date string) or { shopId, addDays } (number)
 */
export async function PATCH(request: NextRequest) {
  try {
    await requireSuperAdmin(request);

    const body = await request.json();
    const { shopId, newEndDate, addDays } = body;

    const shopIdNum = Number(shopId);
    if (!shopIdNum) {
      return NextResponse.json({ error: "shopId is required" }, { status: 400 });
    }

    const shop = await prisma.shop.findUnique({
      where: { id: shopIdNum },
      select: { subscriptionEndDate: true },
    });
    if (!shop) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    let end: Date;
    if (newEndDate) {
      end = new Date(newEndDate);
      end.setHours(0, 0, 0, 0);
    } else if (typeof addDays === "number" && addDays > 0) {
      const base = shop.subscriptionEndDate ? new Date(shop.subscriptionEndDate) : new Date();
      base.setHours(0, 0, 0, 0);
      end = new Date(base);
      end.setDate(end.getDate() + addDays);
    } else {
      return NextResponse.json(
        { error: "Provide newEndDate (ISO date) or addDays (number)" },
        { status: 400 }
      );
    }

    await prisma.shop.update({
      where: { id: shopIdNum },
      data: {
        subscriptionEndDate: end,
        subscriptionStatus: "ACTIVE",
      },
    });

    return NextResponse.json({ success: true, newEndDate: end.toISOString().slice(0, 10) });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Admin Subscriptions Extend]", error);
    return NextResponse.json({ error: "Failed to extend subscription" }, { status: 500 });
  }
}
