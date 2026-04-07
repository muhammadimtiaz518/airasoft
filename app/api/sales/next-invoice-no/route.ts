import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { requirePosAccess } from "@/lib/staff-feature-permissions";
import { assertStaffUiPermission } from "@/lib/staff-ui-permissions";

export const dynamic = "force-dynamic";

const INV_PREFIX = "INV-";
const INV_REGEX = /^INV-(\d+)$/;

/**
 * GET /api/sales/next-invoice-no
 * Returns the next auto-increment invoice number for the shop: INV-0001, INV-0002, ...
 * Read-only; always unique.
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const posErr = await requirePosAccess(request, shopId);
    if (posErr) return posErr;
    const uiSellErr = await assertStaffUiPermission(request, shopId, "canSell");
    if (uiSellErr) return uiSellErr;

    const sales = await prisma.sale.findMany({
      where: { shopId },
      select: { invoiceNo: true },
      orderBy: { id: "desc" },
      take: 2000,
    });
    let maxNum = 0;
    for (const s of sales) {
      const m = s.invoiceNo.match(INV_REGEX);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
    const next = maxNum + 1;
    const invoiceNo = `${INV_PREFIX}${String(next).padStart(4, "0")}`;
    return NextResponse.json({ invoiceNo });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[Sales next-invoice-no]", error);
    return NextResponse.json(
      { error: "Failed to get next invoice number" },
      { status: 500 }
    );
  }
}
