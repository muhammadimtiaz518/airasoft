import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isCloud } from "@/lib/app-mode";
import { shopIdIsDemo } from "@/lib/demo-shop-restrictions";

export const dynamic = "force-dynamic";

type PushItem = {
  entityType: string;
  entityId: string;
  action: "CREATE" | "UPDATE" | "DELETE";
  payload: Record<string, unknown>;
};

export async function POST(request: NextRequest) {
  if (!isCloud()) {
    return NextResponse.json({ error: "Sync push only available in cloud mode" }, { status: 400 });
  }
  try {
    const body = await request.json();
    const { shopId: rawShopId, items } = body as { shopId: number; items: PushItem[] };
    const shopId = Number(rawShopId);
    if (!shopId || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "shopId and items[] required" }, { status: 400 });
    }

    const demoReadonly = await shopIdIsDemo(shopId);

    const results: { entityType: string; entityId: string; ok: boolean; error?: string }[] = [];

    for (const item of items) {
      try {
        if (item.action === "DELETE" && demoReadonly) {
          throw new Error("DELETE blocked for demo shop");
        }
        if (item.action === "DELETE") {
          await deleteEntity(shopId, item.entityType, item.entityId);
        } else {
          await upsertEntity(shopId, item.entityType, item.payload);
        }
        await prisma.syncQueue.create({
          data: {
            shopId,
            entityType: item.entityType,
            entityId: item.entityId,
            action: item.action,
            payload: item.payload as object,
            syncedAt: new Date(),
          },
        }).catch(() => {});
        results.push({ entityType: item.entityType, entityId: item.entityId, ok: true });
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Unknown error";
        results.push({ entityType: item.entityType, entityId: item.entityId, ok: false, error: msg });
      }
    }

    const failed = results.filter((r) => !r.ok);
    return NextResponse.json({
      ok: failed.length === 0,
      results,
      pushedAt: new Date().toISOString(),
    });
  } catch (e) {
    console.error("[sync/push]", e);
    return NextResponse.json({ error: "Sync push failed" }, { status: 500 });
  }
}

async function deleteEntity(shopId: number, entityType: string, entityId: string) {
  switch (entityType) {
    case "Sale":
      await prisma.sale.deleteMany({ where: { shopId, id: Number(entityId) } });
      break;
    case "Customer":
      await prisma.customer.deleteMany({ where: { shopId, id: Number(entityId) } });
      break;
    default:
      throw new Error(`Delete not supported for ${entityType}`);
  }
}

async function upsertEntity(shopId: number, entityType: string, payload: Record<string, unknown>) {
  switch (entityType) {
    case "Sale": {
      const p = payload as { id?: number; invoiceNo: string; customerId: number; totalAmount: number; paidAmount: number; dueAmount: number; date: string; lines?: unknown[] };
      await prisma.sale.upsert({
        where: { shopId_invoiceNo: { shopId, invoiceNo: p.invoiceNo } },
        create: {
          shopId,
          invoiceNo: p.invoiceNo,
          customerId: p.customerId,
          totalAmount: p.totalAmount ?? 0,
          paidAmount: p.paidAmount ?? 0,
          dueAmount: p.dueAmount ?? 0,
          date: p.date ? new Date(p.date) : new Date(),
        },
        update: {
          totalAmount: p.totalAmount ?? 0,
          paidAmount: p.paidAmount ?? 0,
          dueAmount: p.dueAmount ?? 0,
        },
      });
      break;
    }
    case "Customer": {
      const p = payload as { id?: number; name: string; phone?: string; type?: string; balance?: number };
      const id = p.id ?? 0;
      if (id) {
        await prisma.customer.updateMany({
          where: { shopId, id },
          data: {
            name: p.name,
            phone: p.phone ?? null,
            balance: p.balance ?? 0,
          },
        });
      } else {
        await prisma.customer.create({
          data: {
            shopId,
            name: p.name,
            phone: p.phone ?? null,
            type: (p.type as "WALK_IN" | "REGULAR" | "DEALER") ?? "WALK_IN",
            balance: p.balance ?? 0,
          },
        });
      }
      break;
    }
    default:
      throw new Error(`Upsert not supported for ${entityType}`);
  }
}
