import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getPayloadFromRequest } from "@/lib/auth";

// GET /api/staff/attendance - list attendance (Owner/Manager only)
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    const from = searchParams.get("from"); // YYYY-MM-DD
    const to = searchParams.get("to");

    const where: { shopId: number; userId?: number; date?: { gte?: Date; lte?: Date } } = {
      shopId,
    };
    if (userId) where.userId = parseInt(userId, 10);
    if (from || to) {
      where.date = {};
      if (from) where.date.gte = new Date(from);
      if (to) where.date.lte = new Date(to);
    }

    const attendance = await prisma.staffAttendance.findMany({
      where,
      orderBy: [{ date: "desc" }, { loginTime: "desc" }],
      take: 200,
      include: {
        user: { select: { id: true, username: true, name: true, role: true } },
      },
    });

    return NextResponse.json(attendance);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Staff Attendance GET]", error);
    return NextResponse.json({ error: "Failed to fetch attendance" }, { status: 500 });
  }
}

// POST /api/staff/attendance - check in or check out
export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const action = (body.action || "CHECK_IN").toString().toUpperCase();

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    if (action === "CHECK_OUT") {
      const openSession = await prisma.staffAttendance.findFirst({
        where: {
          userId: payload.userId,
          shopId,
          date: today,
          logoutTime: null,
        },
        orderBy: { loginTime: "desc" },
      });
      if (!openSession) {
        return NextResponse.json(
          { error: "No open session to check out from" },
          { status: 400 }
        );
      }
      await prisma.staffAttendance.update({
        where: { id: openSession.id },
        data: { logoutTime: now },
      });
      return NextResponse.json({ success: true, action: "CHECK_OUT" });
    }

    // CHECK_IN
    const existing = await prisma.staffAttendance.findFirst({
      where: {
        userId: payload.userId,
        shopId,
        date: today,
        logoutTime: null,
      },
    });
    if (existing) {
      return NextResponse.json(
        { error: "Already checked in. Check out first." },
        { status: 400 }
      );
    }
    await prisma.staffAttendance.create({
      data: {
        userId: payload.userId,
        shopId,
        loginTime: now,
        date: today,
      },
    });
    return NextResponse.json({ success: true, action: "CHECK_IN" });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Staff Attendance POST]", error);
    return NextResponse.json({ error: "Failed to update attendance" }, { status: 500 });
  }
}
