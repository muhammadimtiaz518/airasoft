import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

/** POST /api/push/register — save FCM web token for the current user (staff PWA). */
export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const token = typeof body.token === "string" ? body.token.trim() : "";
    if (!token || token.length < 20) {
      return NextResponse.json({ error: "Valid FCM token is required" }, { status: 400 });
    }

    const userAgent = request.headers.get("user-agent")?.slice(0, 512) ?? null;

    await prisma.staffFcmToken.upsert({
      where: { token },
      create: {
        userId: payload.userId,
        shopId,
        token,
        userAgent,
      },
      update: {
        userId: payload.userId,
        shopId,
        userAgent,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[POST /api/push/register]", error);
    return NextResponse.json({ error: "Failed to register token" }, { status: 500 });
  }
}
