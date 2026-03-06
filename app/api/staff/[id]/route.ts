import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import bcrypt from "bcryptjs";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireFeature } from "@/lib/shop-features";

// GET /api/staff/[id]
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const featureErr = await requireFeature(shopId, "STAFF_MANAGEMENT");
    if (featureErr) return featureErr;
    const id = parseInt((await params).id, 10);
    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const staff = await prisma.user.findFirst({
      where: { id, shopId },
      select: {
        id: true,
        username: true,
        name: true,
        phone: true,
        email: true,
        role: true,
        status: true,
        dailySalary: true,
        monthlySalary: true,
        dailyAllowance: true,
        commissionPerSale: true,
        faceData: true,
        createdAt: true,
      },
    });

    if (!staff) {
      return NextResponse.json({ error: "Staff not found" }, { status: 404 });
    }

    return NextResponse.json(staff);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Staff GET]", error);
    return NextResponse.json({ error: "Failed to fetch staff" }, { status: 500 });
  }
}

// PATCH /api/staff/[id]
export async function PATCH(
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

    const body = await request.json();
    const updates: {
      name?: string | null;
      phone?: string | null;
      email?: string | null;
      role?: string;
      status?: string;
      password?: string;
      dailySalary?: number | null;
      monthlySalary?: number | null;
      dailyAllowance?: number | null;
      commissionPerSale?: number | null;
      faceData?: unknown;
    } = {};

    if (typeof body.name === "string") updates.name = body.name.trim() || null;
    if (typeof body.phone === "string") updates.phone = body.phone.trim() || null;
    if (typeof body.email === "string") updates.email = body.email.trim() || null;
    if (typeof body.role === "string") {
      const validRoles = ["OWNER", "MANAGER", "CASHIER", "TECHNICIAN", "SALES"];
      if (validRoles.includes(body.role.toUpperCase())) {
        updates.role = body.role.toUpperCase();
      }
    }
    if (typeof body.status === "string" && ["ACTIVE", "DISABLED"].includes(body.status)) {
      updates.status = body.status;
    }
    if (typeof body.password === "string" && body.password.length >= 6) {
      updates.password = await bcrypt.hash(body.password, 10);
    }
    if (body.dailySalary !== undefined) {
      updates.dailySalary = body.dailySalary == null || body.dailySalary === "" ? null : Number(body.dailySalary) || null;
    }
    if (body.monthlySalary !== undefined) {
      updates.monthlySalary = body.monthlySalary == null || body.monthlySalary === "" ? null : Number(body.monthlySalary) || null;
    }
    if (body.dailyAllowance !== undefined) {
      updates.dailyAllowance = body.dailyAllowance == null || body.dailyAllowance === "" ? null : Number(body.dailyAllowance) || null;
    }
    if (body.commissionPerSale !== undefined) {
      updates.commissionPerSale = body.commissionPerSale == null || body.commissionPerSale === "" ? null : Number(body.commissionPerSale) || null;
    }
    if (body.faceData !== undefined) {
      if (body.faceData === null || (Array.isArray(body.faceData) && body.faceData.length === 128)) {
        updates.faceData = body.faceData;
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No updates provided" }, { status: 400 });
    }

    const staff = await prisma.user.updateMany({
      where: { id, shopId },
      data: updates as Prisma.UserUpdateManyMutationInput,
    });

    if (staff.count === 0) {
      return NextResponse.json({ error: "Staff not found" }, { status: 404 });
    }

    const updated = await prisma.user.findFirst({
      where: { id, shopId },
      select: {
        id: true,
        username: true,
        name: true,
        phone: true,
        email: true,
        role: true,
        status: true,
        dailySalary: true,
        monthlySalary: true,
        dailyAllowance: true,
        commissionPerSale: true,
        faceData: true,
        createdAt: true,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Staff PATCH]", error);
    return NextResponse.json({ error: "Failed to update staff" }, { status: 500 });
  }
}
