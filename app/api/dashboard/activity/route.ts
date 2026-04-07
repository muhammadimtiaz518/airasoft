import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

/**
 * GET /api/dashboard/activity
 * Returns recent sales, purchases, and khata entries for the Live Activity panel.
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);

    const [recentSales, recentPurchases, recentKhata, recentRepairs] = await Promise.all([
      prisma.sale.findMany({
        where: { shopId },
        orderBy: { date: "desc" },
        take: 8,
        select: {
          id: true,
          invoiceNo: true,
          totalAmount: true,
          date: true,
          customer: { select: { name: true } },
        },
      }),
      prisma.purchase.findMany({
        where: { shopId },
        orderBy: { createdAt: "desc" },
        take: 8,
        select: {
          id: true,
          invoiceNumber: true,
          totalAmount: true,
          date: true,
          supplier: { select: { name: true } },
        },
      }),
      prisma.khataTransaction.findMany({
        where: { customer: { shopId } },
        orderBy: { createdAt: "desc" },
        take: 8,
        select: {
          id: true,
          type: true,
          amount: true,
          date: true,
          customer: { select: { name: true } },
        },
      }),
      prisma.repairJob.findMany({
        where: { shopId },
        orderBy: { receivedAt: "desc" },
        take: 8,
        select: {
          id: true,
          customerName: true,
          deviceModel: true,
          status: true,
          receivedAt: true,
        },
      }),
    ]);

    return NextResponse.json({
      recentSales: recentSales.map((s) => ({
        id: s.id,
        label: `Invoice #${s.invoiceNo}`,
        amount: s.totalAmount,
        date: s.date,
        party: s.customer?.name ?? "Walk-in",
      })),
      recentPurchases: recentPurchases.map((p) => ({
        id: p.id,
        label: `PO #${p.invoiceNumber}`,
        amount: p.totalAmount,
        date: p.date,
        party: p.supplier?.name ?? "—",
      })),
      recentKhata: recentKhata.map((k) => ({
        id: k.id,
        label: k.type,
        amount: k.amount,
        date: k.date,
        party: k.customer?.name ?? "—",
      })),
      recentRepairs: recentRepairs.map((r) => ({
        id: r.id,
        label: r.deviceModel,
        status: r.status,
        date: r.receivedAt,
        party: r.customerName,
      })),
      // Unified feed: latest 10 events for Recent Activity widget
      feed: (() => {
        type FeedItem = { type: string; message: string; date: Date };
        const items: FeedItem[] = [];
        recentSales.forEach((s) => {
          items.push({
            type: "sale",
            message: `Sale Invoice #${s.invoiceNo} created`,
            date: s.date,
          });
        });
        recentPurchases.forEach((p) => {
          items.push({
            type: "purchase",
            message: `Purchase order #${p.invoiceNumber} added`,
            date: typeof p.date === "string" ? new Date(p.date) : p.date,
          });
        });
        recentKhata.forEach((k) => {
          items.push({
            type: "khata",
            message: "Khata payment received",
            date: k.date,
          });
        });
        recentRepairs.forEach((r) => {
          items.push({
            type: "repair",
            message: r.status === "COMPLETED" || r.status === "DELIVERED" ? "Repair completed" : `Repair ${r.status.toLowerCase()}`,
            date: r.receivedAt,
          });
        });
        items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        return items.slice(0, 10).map((i) => ({ ...i, date: i.date instanceof Date ? i.date.toISOString() : i.date }));
      })(),
    });
  } catch (error) {
    console.error("[Dashboard Activity]", error);
    return NextResponse.json(
      { error: "Failed to fetch activity" },
      { status: 500 }
    );
  }
}
