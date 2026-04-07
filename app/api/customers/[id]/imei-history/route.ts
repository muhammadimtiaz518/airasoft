import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const shopId = await requireShopId(request);
    const customerId = Number((await params).id);
    if (!customerId) {
      return NextResponse.json({ error: "Invalid customer id" }, { status: 400 });
    }

    const saleLines = await prisma.saleLine.findMany({
      where: {
        sale: { customerId, shopId },
        inventoryId: { not: null },
        isReturned: false,
      },
      include: {
        sale: { select: { id: true, invoiceNo: true, date: true } },
        variant: {
          include: { product: { select: { name: true } } },
        },
        inventory: { select: { imei: true, warrantyMonths: true, soldAt: true } },
      },
      orderBy: { sale: { date: "desc" } },
    });

    const rows = saleLines.map((line) => {
      const soldAt = line.inventory?.soldAt;
      const warrantyMonths = line.inventory?.warrantyMonths ?? 0;
      let warrantyExpiry: Date | null = null;
      if (soldAt && warrantyMonths > 0) {
        warrantyExpiry = new Date(soldAt);
        warrantyExpiry.setMonth(warrantyExpiry.getMonth() + warrantyMonths);
      }
      const now = new Date();
      const daysRemaining =
        warrantyExpiry
          ? Math.ceil((warrantyExpiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
          : null;
      const warrantyStatus =
        warrantyExpiry
          ? (daysRemaining !== null && daysRemaining >= 0 ? "Active" : "Expired")
          : "No warranty";

      return {
        id: line.id,
        saleId: line.sale.id,
        invoiceNo: line.sale.invoiceNo,
        imei: line.inventory?.imei ?? "—",
        variant: `${line.variant.product.name} — ${line.variant.sku}`,
        salePrice: line.salePrice,
        warrantyStatus,
      };
    });

    return NextResponse.json(rows);
  } catch (error) {
    console.error("[Customer IMEI History]", error);
    return NextResponse.json(
      { error: "Failed to fetch IMEI history" },
      { status: 500 }
    );
  }
}
