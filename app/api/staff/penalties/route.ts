import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getStaffControls } from "@/lib/staff-controls";

export const dynamic = "force-dynamic";

const PENALTY_REASONS = [
  "LATE_ARRIVAL",
  "INVENTORY_MISTAKE",
  "POLICY_VIOLATION",
  "ABSENCE",
  "OTHER",
];

// GET /api/staff/penalties - List penalties (admin: by staffId, staff: own)
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const controls = await getStaffControls(shopId);
    if (!controls.enablePenaltySystem) {
      return NextResponse.json([]);
    }

    const { searchParams } = new URL(request.url);
    const staffIdParam = searchParams.get("staffId");
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const isAdmin = isOwnerOrManager(payload.role);
    const staffId = isAdmin && staffIdParam ? parseInt(staffIdParam, 10) : payload.userId;

    const where: { staffId: number; date?: { gte?: Date; lte?: Date } } = { staffId };
    if (from || to) {
      where.date = {};
      if (from) where.date.gte = new Date(from);
      if (to) where.date.lte = new Date(to + "T23:59:59");
    }

    const penalties = await prisma.staffPenalty.findMany({
      where,
      orderBy: { date: "desc" },
      take: 100,
      include: {
        staff: { select: { id: true, username: true, name: true } },
      },
    });

    return NextResponse.json(penalties);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Staff Penalties GET]", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

// POST /api/staff/penalties - Create penalty (admin only)
export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const controls = await getStaffControls(shopId);
    if (!controls.enablePenaltySystem) {
      return NextResponse.json({ error: "Penalty system disabled" }, { status: 403 });
    }

    const body = await request.json();
    const { staffId, penaltyReason, penaltyAmount, date, notes } = body;

    if (!staffId || !penaltyReason || penaltyAmount == null) {
      return NextResponse.json({ error: "staffId, penaltyReason, penaltyAmount required" }, { status: 400 });
    }

    const reason = String(penaltyReason);
    if (!PENALTY_REASONS.includes(reason) && reason.length < 3) {
      return NextResponse.json({ error: "Invalid penalty reason" }, { status: 400 });
    }

    const amount = parseFloat(penaltyAmount);
    if (isNaN(amount) || amount < 0) {
      return NextResponse.json({ error: "Invalid penalty amount" }, { status: 400 });
    }

    const staff = await prisma.user.findFirst({
      where: { id: staffId, shopId },
    });
    if (!staff) {
      return NextResponse.json({ error: "Staff not found" }, { status: 404 });
    }

    const penaltyDate = date ? new Date(date) : new Date();

    const penalty = await prisma.staffPenalty.create({
      data: {
        staffId,
        penaltyReason: reason,
        penaltyAmount: amount,
        date: penaltyDate,
        notes: notes ? String(notes) : null,
      },
      include: {
        staff: { select: { id: true, username: true, name: true } },
      },
    });

    return NextResponse.json(penalty);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Staff Penalties POST]", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
