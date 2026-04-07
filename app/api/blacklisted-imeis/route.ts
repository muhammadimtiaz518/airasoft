import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();

    const where = q
      ? {
          AND: [
            { OR: [{ shopId: null }, { shopId }] },
            { imei: { contains: q } },
          ],
        }
      : { OR: [{ shopId: null }, { shopId }] };

    const list = await prisma.blacklistedIMEI.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json(list);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Blacklisted IMEIs GET]", error);
    return NextResponse.json(
      { error: "Failed to fetch blacklist" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const body = await request.json();
    const imei = String(body.imei ?? "").trim();
    const reason = String(body.reason ?? "Reported stolen").trim() || "Reported stolen";

    if (!imei) {
      return NextResponse.json(
        { error: "IMEI is required" },
        { status: 400 }
      );
    }

    const existing = await prisma.blacklistedIMEI.findUnique({
      where: { imei },
    });

    if (existing) {
      return NextResponse.json(
        { error: "IMEI already in blacklist" },
        { status: 400 }
      );
    }

    const entry = await prisma.blacklistedIMEI.create({
      data: { imei, reason, shopId },
    });

    return NextResponse.json(entry);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Blacklisted IMEIs POST]", error);
    return NextResponse.json(
      { error: "Failed to add to blacklist" },
      { status: 500 }
    );
  }
}
