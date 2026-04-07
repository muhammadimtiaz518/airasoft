import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    await requireShopId(request);
    const body = await request.json();
    const imei = String(body.imei ?? "").trim();

    if (!imei) {
      return NextResponse.json(
        { error: "IMEI is required", blacklisted: false },
        { status: 400 }
      );
    }

    const blacklisted = await prisma.blacklistedIMEI.findUnique({
      where: { imei },
    });

    if (blacklisted) {
      return NextResponse.json({
        blacklisted: true,
        warning: "This IMEI is reported stolen.",
        reason: blacklisted.reason,
      });
    }

    return NextResponse.json({ blacklisted: false });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[IMEI check]", error);
    return NextResponse.json({ error: "Failed to check IMEI" }, { status: 500 });
  }
}
