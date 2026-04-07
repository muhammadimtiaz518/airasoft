import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";
import { setShopPushControl } from "@/lib/shop-push-control";

export const dynamic = "force-dynamic";

type PushType = "info" | "warning" | "update";

function isPushType(value: unknown): value is PushType {
  return value === "info" || value === "warning" || value === "update";
}

export async function POST(request: NextRequest) {
  try {
    await requireSuperAdmin(request);
    const body = await request.json();
    const target = body?.target === "all" ? "all" : "shop";
    const shopId = Number(body?.shopId);
    const type = (String(body?.type || "info").toLowerCase() as PushType);
    const message = String(body?.message || "").trim();
    const title = String(body?.title || "Admin Message").trim();
    const controls = body?.controls as
      | { posEnabled?: boolean; scannerEnabled?: boolean; salesEnabled?: boolean }
      | undefined;

    if (!isPushType(type)) {
      return NextResponse.json({ error: "Invalid message type" }, { status: 400 });
    }
    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }
    if (target === "shop" && Number.isNaN(shopId)) {
      return NextResponse.json({ error: "shopId is required for specific shop" }, { status: 400 });
    }

    const shops =
      target === "all"
        ? await prisma.shop.findMany({ where: { isActive: true }, select: { id: true } })
        : [{ id: shopId }];

    await prisma.$transaction(
      shops.map((s) =>
        prisma.shopNotification.create({
          data: {
            shopId: s.id,
            type: type.toUpperCase(),
            title,
            message,
          },
        })
      )
    );

    if (controls && Object.keys(controls).length > 0) {
      await Promise.all(shops.map((s) => setShopPushControl(s.id, controls)));
    }

    return NextResponse.json({ ok: true, affectedShops: shops.length });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Admin Push Control POST]", error);
    return NextResponse.json({ error: "Failed to send admin push" }, { status: 500 });
  }
}
