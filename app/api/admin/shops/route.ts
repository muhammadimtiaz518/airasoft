import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";
import bcrypt from "bcryptjs";

const DEFAULT_COA = [
  { code: "1000", name: "Cash", type: "ASSET" as const },
  { code: "1010", name: "Bank", type: "ASSET" as const },
  { code: "1100", name: "Inventory", type: "ASSET" as const },
  { code: "1200", name: "Accounts Receivable", type: "ASSET" as const },
  { code: "2000", name: "Accounts Payable", type: "LIABILITY" as const },
  { code: "3000", name: "Owner Capital", type: "EQUITY" as const },
  { code: "3100", name: "Retained Earnings", type: "EQUITY" as const },
  { code: "4000", name: "Sales Revenue", type: "INCOME" as const },
  { code: "5000", name: "Purchase Expense", type: "EXPENSE" as const },
];

// GET /api/admin/shops - list all shops (admin only)
export async function GET(request: NextRequest) {
  try {
    await requireSuperAdmin(request);

    const shops = await prisma.shop.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { users: true } },
        users: { select: { username: true } },
        plan: { select: { name: true } },
      },
    });

    const withPlan = shops.map((s) => ({
      ...s,
      planName: s.plan?.name ?? "—",
    }));

    return NextResponse.json(withPlan);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Admin Shops GET]", error);
    return NextResponse.json({ error: "Failed to fetch shops" }, { status: 500 });
  }
}

// POST /api/admin/shops - create shop + owner user (admin only)
export async function POST(request: NextRequest) {
  try {
    await requireSuperAdmin(request);

    const body = await request.json();
    const { name, ownerName, ownerEmail, ownerPassword, planId } = body;

    if (!name || !ownerName || !ownerEmail || !ownerPassword) {
      return NextResponse.json(
        { error: "Shop name, owner name, owner email, and owner password are required" },
        { status: 400 }
      );
    }

    const emailTrim = String(ownerEmail).trim().toLowerCase();
    if (!emailTrim.includes("@")) {
      return NextResponse.json(
        { error: "Valid owner email is required" },
        { status: 400 }
      );
    }

    const existingByEmail = await prisma.user.findFirst({
      where: {
        OR: [{ email: emailTrim }, { username: emailTrim }],
      },
    });
    if (existingByEmail) {
      return NextResponse.json(
        { error: "A user with this email already exists" },
        { status: 400 }
      );
    }

    const planIdNum = planId ? Number(planId) : null;
    if (planIdNum != null && (!Number.isInteger(planIdNum) || planIdNum < 1)) {
      return NextResponse.json(
        { error: "Invalid plan selected" },
        { status: 400 }
      );
    }

    if (planIdNum != null) {
      const plan = await prisma.plan.findFirst({
        where: { id: planIdNum, isActive: true },
      });
      if (!plan) {
        return NextResponse.json(
          { error: "Plan not found or plan is disabled" },
          { status: 400 }
        );
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const shop = await tx.shop.create({
        data: {
          name: String(name).trim(),
          ownerName: String(ownerName).trim(),
          planId: planIdNum,
          isActive: true,
        },
      });

      const hashedPassword = await bcrypt.hash(String(ownerPassword), 10);
      const owner = await tx.user.create({
        data: {
          username: emailTrim,
          email: emailTrim,
          name: String(ownerName).trim(),
          password: hashedPassword,
          role: "OWNER",
          shopId: shop.id,
        },
      });

      await tx.shop.update({
        where: { id: shop.id },
        data: { ownerId: owner.id },
      });

      for (const acc of DEFAULT_COA) {
        await tx.chartOfAccount.create({
          data: { shopId: shop.id, ...acc },
        });
      }

      return { ...shop, ownerId: owner.id };
    });

    return NextResponse.json(result);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Admin Shops POST]", error);
    return NextResponse.json({ error: "Failed to create shop" }, { status: 500 });
  }
}
