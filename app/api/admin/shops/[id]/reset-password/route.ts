import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";
import { generateRandomPassword } from "@/lib/admin-password";

export const dynamic = "force-dynamic";

/** POST /api/admin/shops/[id]/reset-password */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireSuperAdmin(request);
    const id = Number((await params).id);
    if (!id) return NextResponse.json({ error: "Invalid shop id" }, { status: 400 });

    const body = await request.json().catch(() => ({}));
    const newPasswordRaw = typeof body.password === "string" ? body.password.trim() : "";
    const newPassword = newPasswordRaw || generateRandomPassword(14);
    if (newPasswordRaw && newPassword.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
    }

    const shopRow = await prisma.shop.findUnique({
      where: { id },
      select: { ownerId: true },
    });
    if (!shopRow) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    let owner =
      shopRow.ownerId != null
        ? await prisma.user.findUnique({
            where: { id: shopRow.ownerId },
            select: { id: true, username: true, shopId: true },
          })
        : null;

    if (owner && owner.shopId !== id) {
      owner = null;
    }

    if (!owner) {
      owner = await prisma.user.findFirst({
        where: { shopId: id, role: "OWNER" },
        select: { id: true, username: true, shopId: true },
      });
    }

    if (!owner) {
      owner = await prisma.user.findFirst({
        where: { shopId: id, role: "SHOP_ADMIN" },
        select: { id: true, username: true, shopId: true },
      });
    }

    if (!owner) {
      return NextResponse.json(
        { error: "No owner or shop admin account found for this shop" },
        { status: 404 }
      );
    }

    const bcryptMod = await import("bcryptjs");
    const bcrypt = bcryptMod.default ?? bcryptMod;
    const hashed = await bcrypt.hash(newPassword, 10);
    try {
      await prisma.user.update({
        where: { id: owner.id },
        data: { password: hashed, plainPassword: newPassword },
      });
    } catch (updateErr) {
      const um = updateErr instanceof Error ? updateErr.message : String(updateErr);
      if (!/Unknown argument `plainPassword`|Unknown field.*plainPassword/i.test(um)) {
        throw updateErr;
      }
      await prisma.user.update({
        where: { id: owner.id },
        data: { password: hashed },
      });
    }

    return NextResponse.json({ ok: true, username: owner.username, password: newPassword });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    console.error("[POST /api/admin/shops/[id]/reset-password]", error);
    const errMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      {
        error: "Failed to reset password",
        detail: process.env.NODE_ENV === "development" ? errMessage : undefined,
      },
      { status: 500 }
    );
  }
}
