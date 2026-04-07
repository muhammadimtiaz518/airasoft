import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { assertStaffUiPermission } from "@/lib/staff-ui-permissions";
import { getPayloadFromRequest } from "@/lib/auth";
import { getEffectiveStaffPosPermissions, posPermissionBypassRole } from "@/lib/staff-pos-permissions";

export const dynamic = "force-dynamic";

type LineOut = { label: string; quantity: number; lineTotal: number };

/**
 * GET /api/sales/history/[id]
 * Simple receipt payload (no cost, no dealer, no warehouse).
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const uiErr = await assertStaffUiPermission(request, shopId, "canViewHistory");
    if (uiErr) return uiErr;
    const payload = await getPayloadFromRequest(request);
    if (payload && !posPermissionBypassRole(payload.role)) {
      const eff = await getEffectiveStaffPosPermissions(payload.userId, shopId, payload.role);
      if (!eff.canViewHistory) {
        return NextResponse.json({ error: "History is disabled for your account." }, { status: 403 });
      }
    }

    const id = Number((await params).id);
    if (!Number.isInteger(id) || id < 1) {
      return NextResponse.json({ error: "Invalid sale id" }, { status: 400 });
    }

    const sale = await prisma.sale.findFirst({
      where: { id, shopId },
      select: {
        id: true,
        date: true,
        totalAmount: true,
        paidAmount: true,
        paymentMethod: true,
        lines: {
          select: {
            salePrice: true,
            variant: {
              select: {
                product: { select: { name: true } },
                sku: true,
              },
            },
          },
        },
        accessoryLines: {
          select: {
            quantity: true,
            salePrice: true,
            accessory: { select: { name: true } },
          },
        },
      },
    });

    if (!sale) {
      return NextResponse.json({ error: "Sale not found" }, { status: 404 });
    }

    const usedPhones = await prisma.usedPhone.findMany({
      where: { shopId, saleId: id },
      select: { brand: true, model: true, salePrice: true },
    });

    const items: LineOut[] = [];

    for (const ln of sale.lines) {
      const name = ln.variant?.product?.name ?? ln.variant?.sku ?? "Item";
      const price = Number(ln.salePrice) || 0;
      items.push({ label: name, quantity: 1, lineTotal: price });
    }

    for (const al of sale.accessoryLines) {
      const qty = Math.max(1, al.quantity || 1);
      const unit = Number(al.salePrice) || 0;
      items.push({
        label: al.accessory?.name ?? "Accessory",
        quantity: qty,
        lineTotal: unit * qty,
      });
    }

    for (const u of usedPhones) {
      const price = Number(u.salePrice) || 0;
      items.push({
        label: `${u.brand} ${u.model}`.trim() || "Used phone",
        quantity: 1,
        lineTotal: price,
      });
    }

    return NextResponse.json({
      id: sale.id,
      date: sale.date,
      totalAmount: sale.totalAmount,
      paidAmount: sale.paidAmount,
      paymentMethod: sale.paymentMethod,
      items,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[GET /api/sales/history/id]", error);
    return NextResponse.json({ error: "Failed to load receipt" }, { status: 500 });
  }
}
