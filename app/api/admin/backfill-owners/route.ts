import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

/** POST - Backfill ownerId on shops that have none (set to first OWNER user) */
export async function POST(request: NextRequest) {
  try {
    await requireSuperAdmin(request);

    const shops = await prisma.shop.findMany({
      where: { ownerId: null },
      select: { id: true },
    });

    let updated = 0;
    for (const shop of shops) {
      const owner = await prisma.user.findFirst({
        where: { shopId: shop.id, role: "OWNER" },
        select: { id: true },
      });
      if (owner) {
        await prisma.shop.update({
          where: { id: shop.id },
          data: { ownerId: owner.id },
        });
        updated++;
      }
    }

    return NextResponse.json({ updated, total: shops.length });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Admin required" }, { status: 403 });
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
