import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

const STATUSES = ["PENDING", "APPROVED", "REJECTED", "RESOLVED"];

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const id = Number((await params).id);
    const body = await request.json();

    const claim = await prisma.warrantyClaim.findFirst({ where: { id, shopId } });
    if (!claim) return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (body.status && STATUSES.includes(body.status)) {
      const updated = await prisma.warrantyClaim.update({
        where: { id },
        data: { status: body.status },
      });
      return NextResponse.json(updated);
    }
    return NextResponse.json(claim);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
