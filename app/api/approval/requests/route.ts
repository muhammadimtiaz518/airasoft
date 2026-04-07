import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwnerOrManager } from "@/lib/staff-permissions";

export const dynamic = "force-dynamic";

/** GET /api/approval/requests?status=PENDING — owner/manager. */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const status = (searchParams.get("status") ?? "PENDING").toUpperCase();
    const where: { shopId: number; status?: string } = { shopId };
    if (status === "PENDING" || status === "APPROVED" || status === "REJECTED") {
      where.status = status;
    }

    const rows = await prisma.approvalRequest.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        staff: { select: { id: true, name: true, username: true } },
      },
    });

    return NextResponse.json(
      rows.map((r) => ({
        id: r.id,
        staffId: r.staffId,
        staffName: r.staff?.name ?? r.staff?.username ?? "Staff",
        type: r.type,
        value: r.value,
        status: r.status,
        meta: r.meta,
        createdAt: r.createdAt.toISOString(),
        usedAt: r.usedAt?.toISOString() ?? null,
      }))
    );
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[GET /api/approval/requests]", error);
    return NextResponse.json({ error: "Failed to list requests" }, { status: 500 });
  }
}
