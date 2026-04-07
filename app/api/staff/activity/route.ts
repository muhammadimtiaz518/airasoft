import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOwner } from "@/lib/staff-security";

// GET /api/staff/activity - list activity logs (Owner only - dokandar)
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { shopId } = await requireOwner(request);

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    const limit = Math.min(parseInt(searchParams.get("limit") || "100", 10), 500);

    const logs = await prisma.activityLog.findMany({
      where: {
        shopId,
        ...(userId ? { userId: parseInt(userId, 10) } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        user: { select: { id: true, username: true, name: true, role: true } },
      },
    });

    return NextResponse.json(logs);
  } catch (error) {
    const msg = (error as Error).message;
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN_OWNER_ONLY") {
      return NextResponse.json({ error: "Only the shop owner can view activity logs" }, { status: 403 });
    }
    console.error("[Staff Activity GET]", error);
    return NextResponse.json({ error: "Failed to fetch activity" }, { status: 500 });
  }
}
