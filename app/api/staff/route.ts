import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import bcrypt from "bcryptjs";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getPayloadFromRequest } from "@/lib/auth";
import { isValidEmail, isValidPhone } from "@/lib/validation";
import { handleApiError } from "@/lib/api-error";
import { canAddStaff } from "@/lib/shop-plan";
import { requireFeature } from "@/lib/shop-features";
import { sanitizeStaffFeaturePermissionsInput } from "@/lib/staff-feature-permissions";
import { emitPermissionsUpdated } from "@/lib/realtime-permissions";
import { resolveStaffFeaturePermissionsForUserId } from "@/lib/staff-feature-permissions";
import { generateUniqueStaffUsername } from "@/lib/generate-staff-username";

// GET /api/staff - list all staff for the shop
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const featureErr = await requireFeature(shopId, "STAFF_MANAGEMENT");
    if (featureErr) return featureErr;
    const staff = await prisma.user.findMany({
      where: { shopId },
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
        staffFeaturePermissions: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(staff);
  } catch (error) {
    const { message, status } = handleApiError(error, "Staff GET");
    return NextResponse.json({ error: message }, { status });
  }
}

// POST /api/staff - create new staff (Owner/Manager only)
export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const featureErr = await requireFeature(shopId, "STAFF_MANAGEMENT");
    if (featureErr) return featureErr;
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const {
      username,
      password,
      name,
      phone,
      email,
      role,
      dailySalary,
      monthlySalary,
      dailyAllowance,
      commissionPerSale,
      staffFeaturePermissions: staffPermsBody,
    } = body;
    const staffPermsSanitized = sanitizeStaffFeaturePermissionsInput(staffPermsBody);

    const usernameTrimmed = username != null ? String(username).trim() : "";
    const passwordStr = password != null ? String(password) : "";
    const nameTrimmed = name != null ? String(name).trim() : "";
    const emailTrimmed = email != null ? String(email).trim() : "";
    const phoneTrimmed = phone != null ? String(phone).trim() : "";

    if (!passwordStr) {
      return NextResponse.json({ error: "password is required" }, { status: 400 });
    }

    let finalUsername = usernameTrimmed.toLowerCase();
    if (!finalUsername) {
      if (!nameTrimmed) {
        return NextResponse.json(
          { error: "Name is required when username is not provided (username is generated from name)" },
          { status: 400 }
        );
      }
      finalUsername = await generateUniqueStaffUsername(shopId, nameTrimmed);
    }

    const validRoles = ["OWNER", "MANAGER", "CASHIER", "TECHNICIAN", "SALES", "STAFF"];
    const staffRole = (role as string)?.toUpperCase() || "CASHIER";
    if (!validRoles.includes(staffRole)) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }

    if (emailTrimmed && !isValidEmail(emailTrimmed)) {
      return NextResponse.json({ error: "Invalid email format" }, { status: 400 });
    }
    if (phoneTrimmed && !isValidPhone(phoneTrimmed)) {
      return NextResponse.json(
        { error: "Invalid phone: use 10–15 digits (spaces and + allowed)" },
        { status: 400 }
      );
    }

    const allowed = await canAddStaff(shopId);
    if (!allowed) {
      return NextResponse.json(
        { error: "Staff limit reached for your plan. Upgrade to add more staff." },
        { status: 403 }
      );
    }

    const hashedPassword = await bcrypt.hash(passwordStr, 10);

    const user = await prisma.user.create({
      data: {
        shopId,
        username: finalUsername,
        password: hashedPassword,
        name: nameTrimmed || null,
        phone: phoneTrimmed || null,
        email: emailTrimmed || null,
        role: staffRole,
        status: "ACTIVE",
        dailySalary: dailySalary != null ? Number(dailySalary) || null : null,
        monthlySalary: monthlySalary != null ? Number(monthlySalary) || null : null,
        dailyAllowance: dailyAllowance != null ? Number(dailyAllowance) || null : null,
        commissionPerSale: commissionPerSale != null ? Number(commissionPerSale) || null : null,
        ...(staffPermsSanitized !== undefined
          ? {
              staffFeaturePermissions:
                staffPermsSanitized === null
                  ? null
                  : Object.keys(staffPermsSanitized).length > 0
                    ? staffPermsSanitized
                    : undefined,
            }
          : {}),
      },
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
        staffFeaturePermissions: true,
        createdAt: true,
      },
    });

    const effective = await resolveStaffFeaturePermissionsForUserId(user.id, shopId);
    if (effective) emitPermissionsUpdated(user.id, effective);

    return NextResponse.json(user);
  } catch (error) {
    const prismaError = error as { code?: string };
    if (prismaError.code === "P2002") {
      return NextResponse.json({ error: "Username already exists" }, { status: 400 });
    }
    const { message, status } = handleApiError(error, "Staff POST");
    return NextResponse.json({ error: message }, { status });
  }
}
