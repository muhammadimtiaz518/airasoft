import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { computeSessionIsDemo, createToken, TOKEN_NAME, COOKIE_MAX_AGE } from "@/lib/auth";
import { ensureSuperAdminUser } from "@/lib/ensure-super-admin";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/login
 * Body: { usernameOrEmail, password }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const usernameOrEmail = String(body?.usernameOrEmail ?? "").trim();
    const password = String(body?.password ?? "");

    if (!usernameOrEmail || !password) {
      return NextResponse.json(
        { error: "Username and password are required" },
        { status: 400 }
      );
    }

    await ensureSuperAdminUser();

    const identifierLower = usernameOrEmail.toLowerCase();

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { username: usernameOrEmail },
          { username: identifierLower },
          { email: identifierLower },
        ],
      },
      include: { shop: true },
    });

    if (!user || user.role !== "SUPER_ADMIN") {
      return NextResponse.json({ error: "Admin not found" }, { status: 401 });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return NextResponse.json({ error: "Invalid password" }, { status: 401 });
    }

    const token = await createToken({
      userId: user.id,
      shopId: user.shopId,
      username: user.username,
      role: user.role,
      isDemo: computeSessionIsDemo(user, user.shop),
    });

    const response = NextResponse.json({
      success: true,
      role: user.role,
      shopStatus: user.shop?.isActive ? "ACTIVE" : "PENDING",
      token,
    });

    response.cookies.set(TOKEN_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: COOKIE_MAX_AGE,
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("[POST /api/admin/login]", error);
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}

