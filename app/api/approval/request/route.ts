import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { isStaff } from "@/lib/staff-mode";
import {
  getEffectiveStaffPosPermissions,
  maxDiscountAmountForSubtotal,
  posPermissionBypassRole,
} from "@/lib/staff-pos-permissions";
import { getApprovalSettings } from "@/lib/approval-settings";
import {
  normalizeSaleSnapshot,
  proposedSubtotalFromSnapshot,
} from "@/lib/approval-sale-snapshot";
import { computeCatalogSubtotalForSnapshot } from "@/lib/approval-cart-catalog";
import { emitApprovalQueueUpdate } from "@/lib/socket-io-server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const payload = await getPayloadFromRequest(request);
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!isStaff(payload.role) || posPermissionBypassRole(payload.role)) {
      return NextResponse.json({ error: "Only staff mobile accounts may request approval." }, { status: 403 });
    }

    const body = await request.json();
    const type = String(body.type ?? "").toUpperCase();
    if (type !== "DISCOUNT" && type !== "PRICE_EDIT") {
      return NextResponse.json({ error: "Invalid type" }, { status: 400 });
    }

    const settings = await getApprovalSettings(shopId);

    if (type === "DISCOUNT") {
      if (!settings.requireDiscountApproval) {
        return NextResponse.json({ error: "Discount approval is not required for this shop." }, { status: 400 });
      }
      const value = Math.max(0, Number(body.value) || 0);
      if (value <= 0.01) {
        return NextResponse.json({ error: "Discount amount must be greater than zero." }, { status: 400 });
      }
      const eff = await getEffectiveStaffPosPermissions(payload.userId, shopId, payload.role);
      if (!eff.canGiveDiscount) {
        return NextResponse.json({ error: "Discount is disabled for your account." }, { status: 403 });
      }
      const subtotal = Math.max(0, Number(body.cartSubtotal) || 0);
      const cap = maxDiscountAmountForSubtotal(subtotal, eff.maxDiscountPercent);
      if (value > cap + 0.02) {
        return NextResponse.json(
          { error: `Discount exceeds your allowed limit (${eff.maxDiscountPercent}% of cart).` },
          { status: 400 }
        );
      }

      const row = await prisma.approvalRequest.create({
        data: {
          shopId,
          staffId: payload.userId,
          type: "DISCOUNT",
          value,
          status: "PENDING",
          meta: subtotal > 0 ? { cartSubtotal: subtotal } : undefined,
        },
        include: { staff: { select: { id: true, name: true, username: true } } },
      });
      emitApprovalQueueUpdate(shopId, { requestId: row.id });
      return NextResponse.json({
        id: row.id,
        type: row.type,
        value: row.value,
        status: row.status,
        staffName: row.staff?.name ?? row.staff?.username ?? "Staff",
      });
    }

    // PRICE_EDIT
    if (!settings.requirePriceEditApproval) {
      return NextResponse.json({ error: "Price edit approval is not required for this shop." }, { status: 400 });
    }
    const cart = body.cart as {
      lines?: unknown[];
      accessoryLines?: unknown[];
      usedPhoneLines?: unknown[];
    };
    if (!cart || typeof cart !== "object") {
      return NextResponse.json({ error: "cart required for PRICE_EDIT" }, { status: 400 });
    }
    const snapshot = normalizeSaleSnapshot({
      lines: (cart.lines ?? []) as { variantId: number; imei?: string | null; salePrice: number }[],
      accessoryLines: (cart.accessoryLines ?? []) as {
        accessoryProductId: number;
        quantity: number;
        salePrice: number;
      }[],
      usedPhoneLines: (cart.usedPhoneLines ?? []) as { usedPhoneId: number; salePrice: number }[],
    });
    if (
      snapshot.lines.length === 0 &&
      snapshot.accessoryLines.length === 0 &&
      snapshot.usedPhoneLines.length === 0
    ) {
      return NextResponse.json({ error: "Cart is empty." }, { status: 400 });
    }
    const catalog = await computeCatalogSubtotalForSnapshot(shopId, snapshot);
    const proposed = proposedSubtotalFromSnapshot(snapshot);
    if (Math.abs(catalog - proposed) <= 0.05) {
      return NextResponse.json({ error: "No price change from list prices — approval not needed." }, { status: 400 });
    }

    const row = await prisma.approvalRequest.create({
      data: {
        shopId,
        staffId: payload.userId,
        type: "PRICE_EDIT",
        value: proposed,
        status: "PENDING",
        meta: { snapshot, catalogSubtotal: catalog, proposedSubtotal: proposed },
      },
      include: { staff: { select: { id: true, name: true, username: true } } },
    });
    emitApprovalQueueUpdate(shopId, { requestId: row.id });
    return NextResponse.json({
      id: row.id,
      type: row.type,
      value: row.value,
      status: row.status,
      staffName: row.staff?.name ?? row.staff?.username ?? "Staff",
      catalogSubtotal: catalog,
      proposedSubtotal: proposed,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[POST /api/approval/request]", error);
    return NextResponse.json({ error: "Failed to create request" }, { status: 500 });
  }
}
