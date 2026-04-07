import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

const STATUSES = ["PENDING", "APPROVED", "REJECTED", "RESOLVED"];

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const imei = searchParams.get("imei");
    const status = searchParams.get("status");

    const where: { shopId: number; imei?: { contains: string }; status?: string } = { shopId };
    if (imei?.trim()) where.imei = { contains: imei.trim() };
    if (status && STATUSES.includes(status)) where.status = status;

    const claims = await prisma.warrantyClaim.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return NextResponse.json(claims);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Warranty Claims GET]", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const body = await request.json();
    const { imei, issueDescription, status = "PENDING" } = body;

    if (!imei || !issueDescription) {
      return NextResponse.json({ error: "imei and issueDescription required" }, { status: 400 });
    }

    const claim = await prisma.warrantyClaim.create({
      data: {
        shopId,
        imei: String(imei),
        issueDescription: String(issueDescription),
        status: STATUSES.includes(status) ? status : "PENDING",
      },
    });
    return NextResponse.json(claim);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Warranty Claims POST]", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
