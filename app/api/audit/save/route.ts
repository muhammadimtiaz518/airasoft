import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";

export const dynamic = "force-dynamic";

const REASONS = ["LOST", "SALE_NOT_RECORDED", "REPAIR", "TRANSFER", "OTHER"] as const;

export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    const staffId = payload?.userId ?? null;

    const body = await request.json();
    const {
      model,
      variantId,
      systemQty,
      physicalQty,
      missingIMEIs = [],
      reason,
    } = body;

    const modelStr = model ? String(model).trim() : "";
    const sysQty = Math.max(0, parseInt(String(systemQty), 10) || 0);
    const physQty = Math.max(0, parseInt(String(physicalQty), 10) || 0);
    const missingArr = Array.isArray(missingIMEIs)
      ? missingIMEIs.map((s: unknown) => String(s).trim()).filter(Boolean)
      : [];
    const reasonStr = REASONS.includes(reason) ? reason : "OTHER";

    if (!modelStr) {
      return NextResponse.json({ error: "model is required" }, { status: 400 });
    }

    const record = await prisma.stockAuditRecord.create({
      data: {
        shopId,
        variantId: variantId != null ? parseInt(String(variantId), 10) || null : null,
        model: modelStr,
        systemQty: sysQty,
        physicalQty: physQty,
        missingCount: missingArr.length,
        missingImeis: missingArr,
        reason: reasonStr,
        staffId,
      },
    });

    return NextResponse.json(record);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Audit Save]", error);
    return NextResponse.json({ error: "Failed to save audit" }, { status: 500 });
  }
}
