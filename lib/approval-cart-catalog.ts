import { prisma } from "@/lib/prisma";
import type { SaleSnapshot } from "@/lib/approval-sale-snapshot";

/** List prices as shown on staff POS (walk-in / expected / accessory sale). */
export async function computeCatalogSubtotalForSnapshot(
  shopId: number,
  snap: SaleSnapshot
): Promise<number> {
  let catalog = 0;

  for (const l of snap.lines) {
    const v = await prisma.productVariant.findFirst({
      where: { id: l.variantId, product: { shopId } },
      select: { walkInPrice: true, defaultSalePrice: true },
    });
    if (!v) continue;
    const unit = v.walkInPrice ?? v.defaultSalePrice;
    catalog += Number(unit) || 0;
  }

  for (const a of snap.accessoryLines) {
    const p = await prisma.accessoryProduct.findFirst({
      where: { id: a.accessoryProductId, shopId },
      select: { salePrice: true },
    });
    if (!p) continue;
    catalog += a.quantity * (Number(p.salePrice) || 0);
  }

  for (const u of snap.usedPhoneLines) {
    const up = await prisma.usedPhone.findFirst({
      where: { id: u.usedPhoneId, shopId, status: "READY_FOR_SALE" },
      select: { expectedSalePrice: true },
    });
    if (!up) continue;
    catalog += Number(up.expectedSalePrice) || 0;
  }

  return Math.round(catalog * 100) / 100;
}
