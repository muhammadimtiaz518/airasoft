import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";
import { getDaysForDurationType } from "@/lib/subscription";

export const dynamic = "force-dynamic";

const VALID_DURATIONS = ["MONTH_1", "MONTHS_3", "MONTHS_6", "YEAR_1", "YEARS_2", "LIFETIME"] as const;

/**
 * POST /api/admin/subscriptions/assign
 * Set subscription dates for a shop. Admin only.
 * Body: { shopId, durationType?, startDate?, endDate? }
 * If endDate not provided and durationType is not LIFETIME, compute from durationType.
 */
export async function POST(request: NextRequest) {
  try {
    await requireSuperAdmin(request);

    const body = await request.json();
    const { shopId, durationType, startDate, endDate } = body;

    const shopIdNum = Number(shopId);
    if (!shopIdNum) {
      return NextResponse.json(
        { error: "shopId is required" },
        { status: 400 }
      );
    }

    const shop = await prisma.shop.findUnique({ where: { id: shopIdNum } });
    if (!shop) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    const start = startDate ? new Date(startDate) : new Date();
    start.setHours(0, 0, 0, 0);

    let end: Date | null = null;
    if (endDate) {
      end = new Date(endDate);
      end.setHours(0, 0, 0, 0);
    } else if (durationType && VALID_DURATIONS.includes(durationType)) {
      if (durationType === "LIFETIME") {
        end = null;
      } else {
        const days = getDaysForDurationType(durationType);
        if (days > 0) {
          end = new Date(start);
          end.setDate(end.getDate() + days);
        }
      }
    }

    await prisma.shop.update({
      where: { id: shopIdNum },
      data: {
        subscriptionStartDate: start,
        subscriptionEndDate: end,
        subscriptionStatus: "ACTIVE",
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Admin Subscriptions Assign]", error);
    return NextResponse.json({ error: "Failed to assign plan" }, { status: 500 });
  }
}
