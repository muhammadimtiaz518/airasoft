import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { requireOwner } from "@/lib/staff-security";
import { decryptBackup } from "@/lib/backup-crypto";
import { getPayloadFromRequest } from "@/lib/auth";
import { blockIfDemoWrites } from "@/lib/demo-shop-restrictions";

export const dynamic = "force-dynamic";

/**
 * POST /api/backup/restore
 * Restore from backup JSON. Owner only. Replaces existing records safely.
 * Body: { backup: object } or { backup: { encrypted: true, data: base64 }, password: string }.
 */
export async function POST(request: NextRequest) {
  try {
    await requireOwner(request);
    const shopId = await requireShopId(request);
    const jwtPayload = await getPayloadFromRequest(request);
    const demoBlock = await blockIfDemoWrites(shopId, jwtPayload);
    if (demoBlock) return demoBlock;

    const body = await request.json();
    let backup = body.backup;

    if (!backup || typeof backup !== "object") {
      return NextResponse.json(
        { error: "Invalid backup: expected { backup: object }" },
        { status: 400 }
      );
    }

    if (backup.encrypted === true && typeof backup.data === "string") {
      const password = typeof body.password === "string" ? body.password.trim() : "";
      if (!password) {
        return NextResponse.json(
          { error: "Password is required to restore an encrypted backup." },
          { status: 400 }
        );
      }
      try {
        const decrypted = decryptBackup(backup.data, password);
        backup = JSON.parse(decrypted);
      } catch {
        return NextResponse.json(
          { error: "Invalid password or corrupted encrypted backup." },
          { status: 400 }
        );
      }
    }

    if (backup.shopId && Number(backup.shopId) !== shopId) {
      return NextResponse.json(
        { error: "Backup shopId does not match current shop" },
        { status: 400 }
      );
    }

    const restored: Record<string, number> = {};

    await prisma.$transaction(async (tx) => {
      const settingsList = Array.isArray(backup.settings) ? backup.settings : [];
      if (settingsList.length === 0 && backup.settings && typeof backup.settings === "object" && !Array.isArray(backup.settings)) {
        settingsList.push(backup.settings);
      }
      for (const s of settingsList) {
        if (s && (s.shopId === shopId || !s.shopId) && s.key) {
          await (tx as typeof prisma).systemSettings.upsert({
            where: { shopId_key: { shopId, key: s.key } },
            create: { shopId, key: s.key, value: (s.value as object) ?? {} },
            update: { value: (s.value as object) ?? {} },
          });
          restored.settings = (restored.settings ?? 0) + 1;
        }
      }

      if (Array.isArray(backup.customers)) {
        for (const c of backup.customers) {
          if (c.shopId === shopId || !c.shopId) {
            await (tx as typeof prisma).customer.upsert({
              where: { id: c.id },
              create: {
                shopId,
                name: c.name,
                shopName: c.shopName ?? null,
                phone: c.phone ?? null,
                whatsapp: c.whatsapp ?? null,
                address: c.address ?? null,
                city: c.city ?? null,
                creditLimit: c.creditLimit ?? null,
                openingBalance: c.openingBalance ?? 0,
                balance: c.balance ?? 0,
                type: c.type ?? "WALK_IN",
                status: c.status ?? "ACTIVE",
                notes: c.notes ?? null,
              },
              update: {
                name: c.name,
                shopName: c.shopName ?? null,
                phone: c.phone ?? null,
                whatsapp: c.whatsapp ?? null,
                address: c.address ?? null,
                city: c.city ?? null,
                creditLimit: c.creditLimit ?? null,
                openingBalance: c.openingBalance ?? 0,
                balance: c.balance ?? 0,
                type: c.type ?? "WALK_IN",
                status: c.status ?? "ACTIVE",
                notes: c.notes ?? null,
              },
            });
            restored.customers = (restored.customers ?? 0) + 1;
          }
        }
      }

      if (Array.isArray(backup.khataCustomers)) {
        for (const k of backup.khataCustomers) {
          if (k.shopId === shopId || !k.shopId) {
            await (tx as typeof prisma).khataCustomer.upsert({
              where: { id: k.id },
              create: {
                shopId,
                name: k.name,
                phone: k.phone ?? null,
                address: k.address ?? null,
                notes: k.notes ?? null,
                balance: k.balance ?? 0,
              },
              update: {
                name: k.name,
                phone: k.phone ?? null,
                address: k.address ?? null,
                notes: k.notes ?? null,
                balance: k.balance ?? 0,
              },
            });
            restored.khataCustomers = (restored.khataCustomers ?? 0) + 1;
          }
        }
      }

      if (Array.isArray(backup.khataTransactions)) {
        for (const t of backup.khataTransactions) {
          const cust = backup.khataCustomers?.find((k: { id: number }) => k.id === t.customerId);
          if (cust && (cust.shopId === shopId || !cust.shopId)) {
            await (tx as typeof prisma).khataTransaction.upsert({
              where: { id: t.id },
              create: {
                customerId: t.customerId,
                type: t.type,
                amount: t.amount,
                balance: t.balance,
                note: t.note ?? null,
                source: t.source ?? null,
              },
              update: {
                type: t.type,
                amount: t.amount,
                balance: t.balance,
                note: t.note ?? null,
                source: t.source ?? null,
              },
            });
            restored.khataTransactions = (restored.khataTransactions ?? 0) + 1;
          }
        }
      }

      if (Array.isArray(backup.suppliers)) {
        for (const s of backup.suppliers) {
          if (s.shopId === shopId || !s.shopId) {
            await (tx as typeof prisma).supplier.upsert({
              where: { id: s.id },
              create: {
                shopId,
                name: s.name,
                phone: s.phone ?? null,
                address: s.address ?? null,
              },
              update: {
                name: s.name,
                phone: s.phone ?? null,
                address: s.address ?? null,
              },
            });
            restored.suppliers = (restored.suppliers ?? 0) + 1;
          }
        }
      }

      if (Array.isArray(backup.supplierLedger)) {
        for (const e of backup.supplierLedger) {
          if (e.shopId === shopId || !e.shopId) {
            await (tx as typeof prisma).ledgerEntry.upsert({
              where: { id: e.id },
              create: {
                shopId,
                partyType: "SUPPLIER",
                partyId: e.partyId,
                type: e.type,
                description: e.description ?? null,
                debit: e.debit ?? 0,
                credit: e.credit ?? 0,
                balance: e.balance ?? 0,
                referenceId: e.referenceId ?? null,
              },
              update: {
                type: e.type,
                description: e.description ?? null,
                debit: e.debit ?? 0,
                credit: e.credit ?? 0,
                balance: e.balance ?? 0,
                referenceId: e.referenceId ?? null,
              },
            });
            restored.supplierLedger = (restored.supplierLedger ?? 0) + 1;
          }
        }
      }
    });

    return NextResponse.json({
      success: true,
      message: "Restore completed. Settings, customers, khata, suppliers, and supplier ledger updated.",
      restored,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((error as Error).message === "FORBIDDEN_OWNER_ONLY") {
      return NextResponse.json(
        { error: "Only owners can restore backups" },
        { status: 403 }
      );
    }
    console.error("[Backup Restore]", error);
    return NextResponse.json(
      { error: "Failed to restore backup" },
      { status: 500 }
    );
  }
}
