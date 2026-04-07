import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

const STATUSES = ["RECEIVED", "DIAGNOSING", "WAITING_PARTS", "REPAIRING", "COMPLETED", "DELIVERED"];

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const q = searchParams.get("q");

    const where: { shopId: number; status?: string; OR?: object[] } = { shopId };
    if (status && STATUSES.includes(status)) where.status = status;
    if (q?.trim()) {
      where.OR = [
        { customerName: { contains: q, mode: "insensitive" } },
        { customerPhone: { contains: q } },
        { deviceModel: { contains: q, mode: "insensitive" } },
        { imei: { contains: q } },
      ];
    }

    const jobs = await prisma.repairJob.findMany({
      where,
      orderBy: { receivedAt: "desc" },
      take: 100,
      include: {
        technician: { select: { id: true, username: true, name: true } },
      },
    });
    return NextResponse.json(jobs);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Repairs GET]", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const body = await request.json();
    const {
      customerName,
      customerPhone,
      deviceModel,
      imei,
      problemDescription,
      accessoriesReceived,
      status = "RECEIVED",
    } = body;

    if (!customerName || !customerPhone || !deviceModel || !problemDescription) {
      return NextResponse.json(
        { error: "customerName, customerPhone, deviceModel, problemDescription required" },
        { status: 400 }
      );
    }

    const job = await prisma.repairJob.create({
      data: {
        shopId,
        customerName: String(customerName),
        customerPhone: String(customerPhone),
        deviceModel: String(deviceModel),
        imei: imei ? String(imei) : null,
        problemDescription: String(problemDescription),
        accessoriesReceived: accessoriesReceived ? String(accessoriesReceived) : null,
        status: STATUSES.includes(status) ? status : "RECEIVED",
      },
    });
    return NextResponse.json(job);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Repairs POST]", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
