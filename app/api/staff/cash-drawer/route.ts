import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { getStaffSettings } from "@/lib/staff-settings";
import { isOwner } from "@/lib/staff-security";

// GET /api/staff/cash-drawer - list cash drawer sessions (owner) or current user's sessions
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const staffSettings = await getStaffSettings(shopId);
    if (!isOwner(payload.role) && !staffSettings.allowStaffCashDrawer) {
      return NextResponse.json(
        { error: "Cash drawer access disabled. Enable in Staff → Permissions." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const userId = searchParams.get("userId");

    const where: { shopId: number; date?: { gte?: Date; lte?: Date }; userId?: number } = {
      shopId,
    };
    if (!isOwner(payload.role)) {
      where.userId = payload.userId;
    } else if (userId) {
      where.userId = parseInt(userId, 10);
    }
    if (from) where.date = { ...where.date, gte: new Date(from) };
    if (to) where.date = { ...where.date, lte: new Date(to) };

    const sessions = await prisma.staffCashDrawer.findMany({
      where,
      include: { user: { select: { id: true, username: true, name: true } } },
      orderBy: { date: "desc" },
    });

    return NextResponse.json(sessions);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Cash Drawer GET]", error);
    return NextResponse.json({ error: "Failed to fetch cash drawer sessions" }, { status: 500 });
  }
}

// POST /api/staff/cash-drawer - open or close cash drawer
// Body: { action: "open" | "close", date?: "YYYY-MM-DD", openingCash?: number, closingCash?: number }
export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const staffSettings = await getStaffSettings(shopId);
    if (!isOwner(payload.role) && !staffSettings.allowStaffCashDrawer) {
      return NextResponse.json(
        { error: "Cash drawer access disabled. Enable in Staff → Permissions." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const action = body.action as "open" | "close";
    const dateStr = body.date ?? new Date().toISOString().slice(0, 10);
    const date = new Date(dateStr);

    if (action === "open") {
      const openingCash = Number(body.openingCash) || 0;
      const existing = await prisma.staffCashDrawer.findUnique({
        where: {
          userId_shopId_date: {
            userId: payload.userId,
            shopId,
            date,
          },
        },
      });
      if (existing) {
        return NextResponse.json(
          { error: "Cash drawer already opened for this date. Close it first." },
          { status: 400 }
        );
      }
      const session = await prisma.staffCashDrawer.create({
        data: {
          userId: payload.userId,
          shopId,
          date,
          openingCash,
        },
        include: { user: { select: { id: true, username: true, name: true } } },
      });
      return NextResponse.json(session);
    }

    if (action === "close") {
      const closingCash = Number(body.closingCash);
      if (closingCash == null || isNaN(closingCash)) {
        return NextResponse.json(
          { error: "closingCash is required when closing" },
          { status: 400 }
        );
      }
      const existing = await prisma.staffCashDrawer.findUnique({
        where: {
          userId_shopId_date: {
            userId: payload.userId,
            shopId,
            date,
          },
        },
      });
      if (!existing) {
        return NextResponse.json(
          { error: "No open cash drawer found for this date" },
          { status: 404 }
        );
      }
      if (existing.closingCash != null) {
        return NextResponse.json(
          { error: "Cash drawer already closed for this date" },
          { status: 400 }
        );
      }
      const cashDifference = closingCash - existing.openingCash;
      const session = await prisma.staffCashDrawer.update({
        where: { id: existing.id },
        data: {
          closingCash,
          cashDifference,
          closedAt: new Date(),
        },
        include: { user: { select: { id: true, username: true, name: true } } },
      });
      return NextResponse.json(session);
    }

    return NextResponse.json({ error: "Invalid action. Use open or close." }, { status: 400 });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Cash Drawer POST]", error);
    return NextResponse.json({ error: "Failed to update cash drawer" }, { status: 500 });
  }
}
