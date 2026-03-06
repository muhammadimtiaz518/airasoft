import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";

/**
 * GET /api/admin/plans
 * List all plans (for admin management and shop dropdown)
 */
export async function GET(request: NextRequest) {
  try {
    await requireSuperAdmin(request);

    const { searchParams } = new URL(request.url);
    const activeOnly = searchParams.get("activeOnly") === "true";

    const plans = await prisma.plan.findMany({
      orderBy: { id: "asc" },
      where: activeOnly ? { isActive: true } : undefined,
    });

    return NextResponse.json(plans);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Admin Plans GET]", error);
    return NextResponse.json(
      { error: "Failed to fetch plans" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/plans
 * Create a new plan
 */
export async function POST(request: NextRequest) {
  try {
    await requireSuperAdmin(request);

    const body = await request.json();
    const {
      name,
      price,
      staffLimit,
      aiEnabled,
      luckyDraw,
      cloudBackup,
    } = body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json(
        { error: "Plan name is required" },
        { status: 400 }
      );
    }

    const staffLimitNum = staffLimit != null ? Number(staffLimit) : 1;
    const plan = await prisma.plan.create({
      data: {
        name: String(name).trim(),
        price: Number(price) || 0,
        staffLimit: staffLimitNum < 0 ? -1 : Math.max(1, Math.floor(staffLimitNum)),
        aiEnabled: Boolean(aiEnabled),
        luckyDraw: Boolean(luckyDraw),
        cloudBackup: Boolean(cloudBackup),
        isActive: true,
      },
    });

    return NextResponse.json(plan);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Admin Plans POST]", error);
    return NextResponse.json(
      { error: "Failed to create plan" },
      { status: 500 }
    );
  }
}
