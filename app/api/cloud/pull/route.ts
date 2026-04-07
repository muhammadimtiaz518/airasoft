import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { requireOwner } from "@/lib/staff-security";

export const dynamic = "force-dynamic";

/**
 * POST /api/cloud/pull
 * Pull updates from cloud server and merge into local DB.
 */
export async function POST(request: NextRequest) {
  try {
    await requireOwner(request);
    const shopId = await requireShopId(request);

    const cloudUrl = process.env.CLOUD_SYNC_URL;
    if (!cloudUrl) {
      return NextResponse.json(
        { error: "Cloud sync not configured. Set CLOUD_SYNC_URL." },
        { status: 503 }
      );
    }

    const pullUrl = `${cloudUrl.replace(/\/$/, "")}/api/cloud/send?shopId=${shopId}`;
    const res = await fetch(pullUrl, {
      method: "GET",
      headers: { "Content-Type": "application/json" },
    });

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json(
        { error: `Cloud pull failed: ${res.status} ${errText}` },
        { status: 502 }
      );
    }

    const data = await res.json();
    if (!data || data.shopId !== shopId) {
      return NextResponse.json(
        { error: "Invalid cloud response" },
        { status: 400 }
      );
    }

    const merged: Record<string, number> = {};

    await prisma.$transaction(async (tx) => {
      if (Array.isArray(data.customers)) {
        for (const c of data.customers) {
          if (c.shopId === shopId) {
            await (tx as typeof prisma).customer.upsert({
              where: { id: c.id },
              create: {
                shopId,
                name: c.name,
                shopName: c.shopName ?? null,
                phone: c.phone ?? null,
                balance: c.balance ?? 0,
                type: c.type ?? "WALK_IN",
                status: c.status ?? "ACTIVE",
              },
              update: {
                name: c.name,
                shopName: c.shopName ?? null,
                phone: c.phone ?? null,
                balance: c.balance ?? 0,
              },
            });
            merged.customers = (merged.customers ?? 0) + 1;
          }
        }
      }

      if (Array.isArray(data.suppliers)) {
        for (const s of data.suppliers) {
          if (s.shopId === shopId) {
            await (tx as typeof prisma).supplier.upsert({
              where: { id: s.id },
              create: {
                shopId,
                name: s.name,
                phone: s.phone ?? null,
                address: s.address ?? null,
              },
              update: {
                name: s.name,
                phone: s.phone ?? null,
                address: s.address ?? null,
              },
            });
            merged.suppliers = (merged.suppliers ?? 0) + 1;
          }
        }
      }
    });

    return NextResponse.json({
      success: true,
      message: "Data pulled from cloud",
      merged,
      pulledAt: new Date().toISOString(),
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((error as Error).message === "FORBIDDEN_OWNER_ONLY") {
      return NextResponse.json(
        { error: "Only owners can pull from cloud" },
        { status: 403 }
      );
    }
    console.error("[Cloud Pull]", error);
    return NextResponse.json(
      { error: "Failed to pull from cloud" },
      { status: 500 }
    );
  }
}
