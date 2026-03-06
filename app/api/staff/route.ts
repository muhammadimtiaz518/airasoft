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

// GET /api/staff - list all staff for the shop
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
    const { username, password, name, phone, email, role, dailySalary, monthlySalary, dailyAllowance, commissionPerSale } = body;

    if (!username || !password) {
      return NextResponse.json(
        { error: "username and password are required" },
        { status: 400 }
      );
    }

    const validRoles = ["OWNER", "MANAGER", "CASHIER", "TECHNICIAN", "SALES"];
    const staffRole = (role as string)?.toUpperCase() || "CASHIER";
    if (!validRoles.includes(staffRole)) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }

    if (email && !isValidEmail(email)) {
      return NextResponse.json({ error: "Invalid email format" }, { status: 400 });
    }
    if (phone && !isValidPhone(phone)) {
      return NextResponse.json({ error: "Invalid phone format" }, { status: 400 });
    }

    const allowed = await canAddStaff(shopId);
    if (!allowed) {
      return NextResponse.json(
        { error: "Staff limit reached for your plan. Upgrade to add more staff." },
        { status: 403 }
      );
    }

    const hashedPassword = await bcrypt.hash(String(password), 10);

    const user = await prisma.user.create({
      data: {
        shopId,
        username: String(username).trim().toLowerCase(),
        password: hashedPassword,
        name: name ? String(name).trim() : null,
        phone: phone ? String(phone).trim() : null,
        email: email ? String(email).trim() : null,
        role: staffRole,
        status: "ACTIVE",
        dailySalary: dailySalary != null ? Number(dailySalary) || null : null,
        monthlySalary: monthlySalary != null ? Number(monthlySalary) || null : null,
        dailyAllowance: dailyAllowance != null ? Number(dailyAllowance) || null : null,
        commissionPerSale: commissionPerSale != null ? Number(commissionPerSale) || null : null,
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
        createdAt: true,
      },
    });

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
