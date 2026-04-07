import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";

// GET /api/admin/shops/[id] - fetch single shop (admin only)
export const dynamic = "force-dynamic";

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

    let shop;
    try {
      shop = await prisma.shop.findUnique({
        where: { id },
        include: {
          _count: { select: { users: true } },
          owner: { select: { username: true, plainPassword: true } },
          users: {
            where: { role: { in: ["OWNER", "SHOP_ADMIN"] } },
            take: 1,
            orderBy: { id: "asc" },
            select: { username: true, plainPassword: true },
          },
        },
      });
    } catch (queryError) {
      const message = queryError instanceof Error ? queryError.message : String(queryError);
      const missingPlainPassword =
        /plain_password|plainPassword|column.*does not exist|Unknown column|Unknown field/i.test(
          message
        );
      if (!missingPlainPassword) throw queryError;

      shop = await prisma.shop.findUnique({
        where: { id },
        include: {
          _count: { select: { users: true } },
          owner: { select: { username: true } },
          users: {
            where: { role: { in: ["OWNER", "SHOP_ADMIN"] } },
            take: 1,
            orderBy: { id: "asc" },
            select: { username: true },
          },
        },
      });
    }

    if (!shop) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    // Prefer login user belonging to this shop; then Shop.owner relation.
    let ownerCred =
      (shop.users?.[0]?.username ? shop.users[0] : null) ??
      (shop.owner?.username ? shop.owner : null);

    if (!ownerCred?.username && shop.ownerId != null) {
      try {
        ownerCred = await prisma.user.findFirst({
          where: { id: shop.ownerId, shopId: id },
          select: { username: true, plainPassword: true },
        });
      } catch {
        ownerCred = await prisma.user.findFirst({
          where: { id: shop.ownerId, shopId: id },
          select: { username: true },
        });
      }
    }

    return NextResponse.json({
      id: shop.id,
      shopName: shop.name,
      owner: shop.ownerName,
      username: ownerCred?.username ?? null,
      plainPassword: (ownerCred as { plainPassword?: string | null } | null)?.plainPassword ?? null,
      status: shop.isActive ? "Active" : "Inactive",
      createdAt: shop.createdAt,
      phone: shop.phone,
      address: shop.address,
      city: shop.city,
      _count: shop._count,
    });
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

// DELETE /api/admin/shops/[id] - hard delete shop and cascaded related data (super admin only)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireSuperAdmin(request);
    const id = Number((await params).id);
    if (!id) {
      return NextResponse.json({ error: "Invalid shop id" }, { status: 400 });
    }

    const target = await prisma.shop.findUnique({
      where: { id },
      select: { id: true, isDemo: true },
    });
    if (!target) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }
    if (target.isDemo) {
      return NextResponse.json(
        { error: "The demo showcase shop cannot be deleted." },
        { status: 403 }
      );
    }

    // Clear owner pointer, then remove the shop row (related rows cascade per schema: sales, staff/users, inventory, etc.).
    await prisma.$transaction(async (tx) => {
      await tx.shop.update({
        where: { id },
        data: { ownerId: null },
      });
      await tx.shop.delete({ where: { id } });
    });

    return NextResponse.json({ ok: true, id, message: "Shop deleted permanently" });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Admin Shops DELETE]", error);
    const errMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      {
        error: "Failed to delete shop",
        detail: process.env.NODE_ENV === "development" ? errMessage : undefined,
      },
      { status: 500 }
    );
  }
}
