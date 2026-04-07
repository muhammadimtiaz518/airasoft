import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { recordIMEIHistory } from "@/lib/imei-history";

export const dynamic = "force-dynamic";

const TEST_ITEMS = ["display", "touch", "camera", "speaker", "microphone", "battery", "charging", "faceId", "wifi"] as const;

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const shopId = await requireShopId(request);
    const id = Number((await params).id);
    const body = await request.json();
    const { assignedTechnician } = body;

    if (!id) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

    const existing = await prisma.usedPhone.findFirst({ where: { id, shopId } });
    if (!existing) return NextResponse.json({ error: "Used phone not found" }, { status: 404 });

    const updateData: { assignedTechnician?: number | null } = {};
    if (assignedTechnician !== undefined) {
      updateData.assignedTechnician = assignedTechnician != null ? Number(assignedTechnician) : null;
    }

    const phone = await prisma.usedPhone.update({
      where: { id },
      data: updateData,
      include: { technician: { select: { id: true, username: true } } },
    });
    return NextResponse.json(phone);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Used phone test assign]", error);
    return NextResponse.json({ error: "Failed to assign technician" }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const shopId = await requireShopId(request);
    const id = Number((await params).id);
    const body = await request.json();
    const testResults = body.testResults as Record<string, string> | undefined;

    if (!id) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    if (!testResults || typeof testResults !== "object") {
      return NextResponse.json({ error: "testResults object is required" }, { status: 400 });
    }

    const phone = await prisma.usedPhone.findFirst({ where: { id, shopId } });
    if (!phone) return NextResponse.json({ error: "Used phone not found" }, { status: 404 });

    const results: Record<string, string> = {};
    for (const key of TEST_ITEMS) {
      const val = testResults[key];
      if (val === "PASS" || val === "FAIL") results[key] = val;
    }

    const allPass = Object.keys(results).length > 0 && Object.values(results).every((v) => v === "PASS");
    const newStatus = allPass ? "READY_FOR_SALE" : "NEEDS_REPAIR";

    const updated = await prisma.usedPhone.update({
      where: { id },
      data: { testResults: results, status: newStatus, testedAt: new Date() },
      include: { technician: { select: { id: true, username: true } } },
    });

    await recordIMEIHistory(prisma, {
      imei: phone.imei1,
      event: "TESTED",
      referenceType: "USED_PHONE",
      referenceId: String(id),
      shopId,
    });

    return NextResponse.json(updated);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Used phone test submit]", error);
    return NextResponse.json({ error: "Failed to submit test results" }, { status: 500 });
  }
}
