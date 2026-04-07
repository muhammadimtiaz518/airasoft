import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const items = await prisma.inventoryItem.findMany({
      where: {
        shopId,
        status: "SOLD",
        soldAt: { not: null },
        imei: { not: null },
      },
      include: {
        variant: {
          select: {
            sku: true,
            product: { select: { name: true } },
          },
        },
      },
    });

    const customerIds = Array.from(new Set(items.map((i) => i.customerId).filter((id): id is number => id != null)));
    const customers =
      customerIds.length > 0
        ? await prisma.customer.findMany({
            where: { shopId, id: { in: customerIds } },
            select: { id: true, name: true },
          })
        : [];
    const customerMap = Object.fromEntries(customers.map((c) => [c.id, c.name]));

    const rows = items.map((item) => {
      const soldAt = item.soldAt ? new Date(item.soldAt) : null;
      const warrantyMonths = item.warrantyMonths ?? 0;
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
      const status = warrantyExpiry
        ? (daysRemaining !== null && daysRemaining >= 0 ? "Active" : "Expired")
        : "No warranty";

      return {
        id: item.id,
        imei: item.imei,
        variant: item.variant,
        customerId: item.customerId,
        customer: item.customerId ? customerMap[item.customerId] ?? "—" : "—",
        saleDate: soldAt?.toISOString() ?? null,
        warrantyExpiry: warrantyExpiry?.toISOString() ?? null,
        daysRemaining,
        status,
      };
    });

    return NextResponse.json(rows);
  } catch (error) {
    console.error("[Warranty Report]", error);
    return NextResponse.json(
      { error: "Failed to fetch warranty report" },
      { status: 500 }
    );
  }
}
