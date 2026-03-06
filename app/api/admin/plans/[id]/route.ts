import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";

/**
 * PATCH /api/admin/plans/[id]
 * Update plan (edit or disable)
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireSuperAdmin(request);

    const id = Number((await params).id);
    if (!Number.isInteger(id) || id < 1) {
      return NextResponse.json({ error: "Invalid plan id" }, { status: 400 });
    }

    const body = await request.json();
    const {
      name,
      price,
      staffLimit,
      aiEnabled,
      luckyDraw,
      cloudBackup,
      isActive,
    } = body;

    const update: {
      name?: string;
      price?: number;
      staffLimit?: number;
      aiEnabled?: boolean;
      luckyDraw?: boolean;
      cloudBackup?: boolean;
      isActive?: boolean;
    } = {};

    if (typeof name === "string" && name.trim()) update.name = name.trim();
    if (typeof price === "number") update.price = price;
    if (staffLimit !== undefined) {
      const n = Number(staffLimit);
      update.staffLimit = n < 0 ? -1 : Math.max(1, Math.floor(n));
    }
    if (typeof aiEnabled === "boolean") update.aiEnabled = aiEnabled;
    if (typeof luckyDraw === "boolean") update.luckyDraw = luckyDraw;
    if (typeof cloudBackup === "boolean") update.cloudBackup = cloudBackup;
    if (typeof isActive === "boolean") update.isActive = isActive;

    const plan = await prisma.plan.update({
      where: { id },
      data: update,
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
    if (error && typeof error === "object" && "code" in error && error.code === "P2025") {
      return NextResponse.json({ error: "Plan not found" }, { status: 404 });
    }
    console.error("[Admin Plans PATCH]", error);
    return NextResponse.json(
      { error: "Failed to update plan" },
      { status: 500 }
    );
  }
}
