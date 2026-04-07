import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwner } from "@/lib/staff-security";

// GET /api/staff/commission - list commissions (Owner: all; Staff: own only)
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get("limit") || "100", 10), 500);

    const where: { sale: { shopId: number }; staffId?: number } = {
      sale: { shopId },
    };
    if (!isOwner(payload.role)) {
      where.staffId = payload.userId;
    }

    const commissions = await prisma.staffCommission.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        staff: { select: { id: true, name: true, username: true } },
        sale: { select: { id: true, invoiceNo: true, date: true } },
      },
    });

    return NextResponse.json(commissions);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Staff Commission GET]", error);
    return NextResponse.json({ error: "Failed to fetch commissions" }, { status: 500 });
  }
}
