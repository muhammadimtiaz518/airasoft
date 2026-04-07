import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireShopId } from "@/lib/shop-context";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getFirebaseMessaging } from "@/lib/fcm-admin";

export const dynamic = "force-dynamic";

/** POST /api/push/send — owner/manager: send FCM to selected staff in this shop. */
export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload || !isOwnerOrManager(payload.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const text = typeof body.body === "string" ? body.body.trim() : "";
    const staffIdsRaw = body.staffIds;
    const openUrl =
      typeof body.url === "string" && body.url.trim().startsWith("/")
        ? body.url.trim()
        : "/";

    if (!title || !text) {
      return NextResponse.json({ error: "title and body are required" }, { status: 400 });
    }

    const staffIds = Array.isArray(staffIdsRaw)
      ? staffIdsRaw.map((x: unknown) => Number(x)).filter((n) => Number.isFinite(n) && n > 0)
      : [];

    if (staffIds.length === 0) {
      return NextResponse.json({ error: "Select at least one staff member" }, { status: 400 });
    }

    const validUsers = await prisma.user.findMany({
      where: { shopId, id: { in: staffIds } },
      select: { id: true },
    });
    const allowedIds = new Set(validUsers.map((u) => u.id));
    const filteredIds = staffIds.filter((id) => allowedIds.has(id));
    if (filteredIds.length === 0) {
      return NextResponse.json({ error: "No valid staff selected" }, { status: 400 });
    }

    const rows = await prisma.staffFcmToken.findMany({
      where: { shopId, userId: { in: filteredIds } },
      select: { token: true },
    });
    const tokens = [...new Set(rows.map((r) => r.token))];
    if (tokens.length === 0) {
      return NextResponse.json({
        ok: true,
        sent: 0,
        message: "No registered devices for selected staff (open the staff app once and allow notifications).",
      });
    }

    const messaging = getFirebaseMessaging();
    if (!messaging) {
      return NextResponse.json(
        { error: "Push is not configured. Set FIREBASE_SERVICE_ACCOUNT_JSON on the server." },
        { status: 503 }
      );
    }

    const hdrOrigin = request.headers.get("origin");
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const proto = request.headers.get("x-forwarded-proto") || "https";
    const fromForwarded =
      forwardedHost && !hdrOrigin?.startsWith("http")
        ? `${proto}://${forwardedHost}`
        : "";
    const envBase = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_CLOUD_API_URL || "")
      .trim()
      .replace(/\/$/, "");
    const origin =
      hdrOrigin?.startsWith("http") ? hdrOrigin : fromForwarded || envBase;
    const absoluteUrl =
      origin && origin.startsWith("http")
        ? `${origin.replace(/\/$/, "")}${openUrl}`
        : openUrl;

    const FCM_MULTICAST_MAX = 500;
    let successCount = 0;
    let failureCount = 0;
    for (let i = 0; i < tokens.length; i += FCM_MULTICAST_MAX) {
      const chunk = tokens.slice(i, i + FCM_MULTICAST_MAX);
      const res = await messaging.sendEachForMulticast({
        tokens: chunk,
        data: {
          title,
          body: text,
          url: openUrl,
        },
        webpush: {
          fcmOptions: {
            link: absoluteUrl.startsWith("http") ? absoluteUrl : undefined,
          },
        },
      });
      successCount += res.successCount;
      failureCount += res.failureCount;
    }

    return NextResponse.json({
      ok: true,
      sent: successCount,
      failed: failureCount,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[POST /api/push/send]", error);
    return NextResponse.json({ error: "Failed to send notification" }, { status: 500 });
  }
}
