import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { computeSessionIsDemo, createToken, TOKEN_NAME, COOKIE_MAX_AGE } from "@/lib/auth";
import { resolveStaffFeaturePermissions } from "@/lib/staff-feature-permissions";
import { recordStaffDevicePresenceOnLogin } from "@/lib/staff-device-presence";

export const dynamic = "force-dynamic";

const FACE_MATCH_THRESHOLD = 0.6;

function euclideanDistance(a: number[], b: number[]): number {
  if (a.length !== b.length) return Infinity;
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { faceDescriptor, deviceId: faceDeviceId, deviceLabel: faceDeviceLabel } = body;

    if (!Array.isArray(faceDescriptor) || faceDescriptor.length !== 128) {
      return NextResponse.json(
        { error: "Valid face descriptor (128 numbers) is required" },
        { status: 400 }
      );
    }

    const users = await prisma.user.findMany({
      where: {
        faceData: { not: null },
        status: "ACTIVE",
      },
      include: { shop: true },
    });

    let bestMatch: { user: (typeof users)[0]; distance: number } | null = null;

    for (const user of users) {
      const stored = user.faceData as number[] | null;
      if (!stored || stored.length !== 128) continue;

      const distance = euclideanDistance(faceDescriptor, stored);
      if (distance < FACE_MATCH_THRESHOLD) {
        if (!bestMatch || distance < bestMatch.distance) {
          bestMatch = { user, distance };
        }
      }
    }

    if (!bestMatch) {
      return NextResponse.json(
        { error: "Face not recognized. Please register your face or use password login." },
        { status: 401 }
      );
    }

    const user = bestMatch.user;

    if (!user.shop.isActive) {
      return NextResponse.json({ error: "Shop is inactive" }, { status: 403 });
    }

    const token = await createToken({
      userId: user.id,
      shopId: user.shopId,
      username: user.username,
      role: user.role,
      isDemo: computeSessionIsDemo(user, user.shop),
    });

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    await prisma.staffAttendance.create({
      data: {
        userId: user.id,
        shopId: user.shopId,
        loginTime: now,
        date: today,
      },
    }).catch(() => {});

    const permissions = await resolveStaffFeaturePermissions(
      user.shopId,
      user.role,
      user.staffFeaturePermissions
    );

    const response = NextResponse.json({
      success: true,
      shop: { id: user.shop.id, name: user.shop.name },
      role: user.role,
      token,
      permissions,
      permissionsVersion: 1,
    });
    response.cookies.set(TOKEN_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: COOKIE_MAX_AGE,
      path: "/",
    });

    await recordStaffDevicePresenceOnLogin(
      request,
      user.shopId,
      user.id,
      user.role,
      faceDeviceId,
      faceDeviceLabel
    ).catch(() => {});

    return response;
  } catch (error) {
    console.error("[Auth Face Login]", error);
    return NextResponse.json({ error: "Face login failed" }, { status: 500 });
  }
}
