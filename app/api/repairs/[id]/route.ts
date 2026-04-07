import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

const STATUSES = ["RECEIVED", "DIAGNOSING", "WAITING_PARTS", "REPAIRING", "COMPLETED", "DELIVERED"];

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const id = Number((await params).id);
    const job = await prisma.repairJob.findFirst({
      where: { id, shopId },
      include: {
        technician: { select: { id: true, username: true, name: true } },
      },
    });
    if (!job) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(job);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const id = Number((await params).id);
    const body = await request.json();

    const job = await prisma.repairJob.findFirst({ where: { id, shopId } });
    if (!job) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const updates: Record<string, unknown> = {};
    if (body.status !== undefined && STATUSES.includes(body.status)) {
      updates.status = body.status;
      if (body.status === "COMPLETED") updates.completedAt = new Date();
      if (body.status === "DELIVERED") updates.deliveredAt = new Date();
    }
    if (body.technicianId !== undefined) {
      updates.technicianId = body.technicianId ? Number(body.technicianId) : null;
      updates.assignedAt = body.technicianId ? new Date() : null;
    }
    if (body.serviceCharges !== undefined) updates.serviceCharges = parseFloat(body.serviceCharges) || 0;
    if (body.partsCost !== undefined) updates.partsCost = parseFloat(body.partsCost) || 0;
    if (body.customerName !== undefined) updates.customerName = String(body.customerName);
    if (body.customerPhone !== undefined) updates.customerPhone = String(body.customerPhone);
    if (body.deviceModel !== undefined) updates.deviceModel = String(body.deviceModel);
    if (body.imei !== undefined) updates.imei = body.imei ? String(body.imei) : null;
    if (body.problemDescription !== undefined) updates.problemDescription = String(body.problemDescription);
    if (body.accessoriesReceived !== undefined) updates.accessoriesReceived = body.accessoriesReceived ? String(body.accessoriesReceived) : null;

    const serviceCharges = (updates.serviceCharges as number) ?? job.serviceCharges;
    const partsCost = (updates.partsCost as number) ?? job.partsCost;
    updates.totalCost = serviceCharges + partsCost;

    const updated = await prisma.repairJob.update({
      where: { id },
      data: updates as object,
      include: {
        technician: { select: { id: true, username: true, name: true } },
      },
    });
    return NextResponse.json(updated);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
