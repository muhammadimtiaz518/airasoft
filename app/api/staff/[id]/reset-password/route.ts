import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import bcrypt from "bcryptjs";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireFeature } from "@/lib/shop-features";
import crypto from "crypto";

export const dynamic = "force-dynamic";

const RESETTABLE_ROLES = new Set(["MANAGER", "CASHIER", "TECHNICIAN", "SALES"]);

function generateRandomPassword(length = 10): string {
  const chars = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVW23456789";
  const buf = crypto.randomBytes(length);
  return Array.from(buf, (b) => chars[b % chars.length]).join("");
}

/**
 * POST /api/staff/[id]/reset-password
 * Generates a new password (hashed in DB), returns plaintext once in the response only.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const featureErr = await requireFeature(shopId, "STAFF_MANAGEMENT");
    if (featureErr) return featureErr;
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const id = parseInt((await params).id, 10);
    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const target = await prisma.user.findFirst({
      where: { id, shopId },
      select: { id: true, username: true, name: true, role: true },
    });

    if (!target) {
      return NextResponse.json({ error: "Staff not found" }, { status: 404 });
    }

    if (!RESETTABLE_ROLES.has(target.role)) {
      return NextResponse.json(
        { error: "Password reset is only available for staff accounts (manager, cashier, sales, technician)." },
        { status: 403 }
      );
    }

    const newPassword = generateRandomPassword(10);
    const hashed = await bcrypt.hash(newPassword, 10);

    const updated = await prisma.user.updateMany({
      where: { id, shopId },
      data: {
        password: hashed,
        plainPassword: null,
      },
    });

    if (updated.count === 0) {
      return NextResponse.json({ error: "Failed to update password" }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      username: target.username,
      name: target.name,
      newPassword,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[POST /api/staff/[id]/reset-password]", error);
    return NextResponse.json({ error: "Failed to reset password" }, { status: 500 });
  }
}
