import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { getStaffSettings } from "@/lib/staff-settings";

// GET /api/stock-audit/[id]/used-models/imeis?brand=X&model=Y - IMEI list for used phone model
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const id = parseInt((await params).id, 10);
    if (isNaN(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const brand = searchParams.get("brand");
    const model = searchParams.get("model");

    if (!brand || !model) {
      return NextResponse.json({ error: "brand and model query params are required" }, { status: 400 });
    }

    const task = await prisma.stockAuditTask.findFirst({
      where: { id, shopId },
    });

    if (!task) {
      return NextResponse.json({ error: "Audit task not found" }, { status: 404 });
    }

    if (!isOwnerOrManager(payload.role)) {
      const settings = await getStaffSettings(shopId);
      if (!settings.allowStaffStockAudit) {
        return NextResponse.json(
          { error: "Staff stock audit is disabled. Contact owner." },
          { status: 403 }
        );
      }
      if (task.staffId !== payload.userId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const phones = await prisma.usedPhone.findMany({
      where: {
        shopId,
        brand,
        model,
        status: { not: "SOLD" },
      },
      select: { id: true, imei1: true, imei2: true, purchasePrice: true },
    });

    const items = phones.map((p) => ({
      id: p.id,
      imei: p.imei1,
      imei2: p.imei2,
      purchasePrice: p.purchasePrice,
    }));

    return NextResponse.json(items);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Stock Audit Used IMEIs GET]", error);
    return NextResponse.json({ error: "Failed to fetch IMEIs" }, { status: 500 });
  }
}
