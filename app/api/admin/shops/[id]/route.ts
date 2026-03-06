import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";

// GET /api/admin/shops/[id] - fetch single shop (admin only)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireSuperAdmin(request);

    const id = Number((await params).id);
    if (!id) {
      return NextResponse.json({ error: "Invalid shop id" }, { status: 400 });
    }

    const shop = await prisma.shop.findUnique({
      where: { id },
      include: {
        _count: { select: { users: true } },
        users: { select: { username: true } },
        account: {
          select: {
            subscriptions: {
              where: { status: "ACTIVE" },
              take: 1,
              orderBy: { endDate: "desc" },
              include: { plan: { select: { planName: true } } },
            },
          },
        },
      },
    });

    if (!shop) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    const planName = shop.account?.subscriptions?.[0]?.plan?.planName ?? null;
    return NextResponse.json({ ...shop, planName });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Admin Shops GET id]", error);
    return NextResponse.json({ error: "Failed to fetch shop" }, { status: 500 });
  }
}

// PATCH /api/admin/shops/[id] - update shop (admin only)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireSuperAdmin(request);

    const id = Number((await params).id);
    if (!id) {
      return NextResponse.json({ error: "Invalid shop id" }, { status: 400 });
    }

    const body = await request.json();
    const updates: { name?: string; ownerName?: string | null; phone?: string | null; address?: string | null; city?: string | null; isActive?: boolean } = {};
    if (typeof body.name === "string") updates.name = body.name.trim();
    if (body.ownerName !== undefined) updates.ownerName = body.ownerName ? String(body.ownerName).trim() : null;
    if (body.phone !== undefined) updates.phone = body.phone ? String(body.phone).trim() : null;
    if (body.address !== undefined) updates.address = body.address ? String(body.address).trim() : null;
    if (body.city !== undefined) updates.city = body.city ? String(body.city).trim() : null;
    if (typeof body.isActive === "boolean") updates.isActive = body.isActive;

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No updates provided" }, { status: 400 });
    }

    const shop = await prisma.shop.update({
      where: { id },
      data: updates,
    });

    return NextResponse.json(shop);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Admin Shops PATCH]", error);
    return NextResponse.json({ error: "Failed to update shop" }, { status: 500 });
  }
}
