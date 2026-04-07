import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isLocal } from "@/lib/app-mode";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

/** POST: apply pulled cloud data to local DB (local mode only). */
export async function POST(request: NextRequest) {
  if (!isLocal()) {
    return NextResponse.json({ error: "Apply only in local mode" }, { status: 400 });
  }
  try {
    const shopId = await requireShopId(request);
    const body = await request.json();
    const { sales = [], customers = [], inventoryItems = [] } = body;

    const applied = { sales: 0, customers: 0, inventoryItems: 0 };

    for (const c of customers) {
      const existing = await prisma.customer.findFirst({ where: { shopId, id: c.id } });
      if (existing) {
        await prisma.customer.update({ where: { id: c.id }, data: { name: c.name, phone: c.phone ?? null, balance: c.balance ?? 0 } }).catch(() => {});
      } else {
        await prisma.customer.create({
          data: {
            shopId,
            name: c.name,
            phone: c.phone ?? null,
            type: (c.type as "WALK_IN" | "REGULAR" | "DEALER") ?? "WALK_IN",
            balance: c.balance ?? 0,
          },
        }).catch(() => {});
      }
      applied.customers++;
    }

    for (const s of sales) {
      await prisma.sale.upsert({
        where: { shopId_invoiceNo: { shopId, invoiceNo: s.invoiceNo } },
        create: {
          shopId,
          invoiceNo: s.invoiceNo,
          customerId: s.customerId,
          totalAmount: s.totalAmount ?? 0,
          paidAmount: s.paidAmount ?? 0,
          dueAmount: s.dueAmount ?? 0,
          date: s.date ? new Date(s.date) : new Date(),
        },
        update: {
          totalAmount: s.totalAmount ?? 0,
          paidAmount: s.paidAmount ?? 0,
          dueAmount: s.dueAmount ?? 0,
        },
      }).catch(() => {});
      applied.sales++;
    }

    return NextResponse.json({ ok: true, applied });
  } catch (e) {
    if ((e as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[sync/apply]", e);
    return NextResponse.json({ error: "Apply failed" }, { status: 500 });
  }
}
