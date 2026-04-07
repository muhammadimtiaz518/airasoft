/*
 * Airasoft Khata System
 * Status: LOCKED MODULE
 * Version: v1.0
 *
 * This module is finalized and should not be modified unless fixing bugs.
 * Do not change database schema or core logic without version upgrade.
 */
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOwnerOrManager } from "@/lib/staff-security";

export const dynamic = "force-dynamic";

const OVERDUE_DAYS = 15;
const HIGH_BALANCE_THRESHOLD = 10000;
const TOP_DEBTORS_LIMIT = 5;

/**
 * GET /api/khata/alerts
 * Returns AI alerts: overdue (15+ days unpaid), high balance, top debtors.
 * Owner and Manager only.
 */
export async function GET(request: NextRequest) {
  try {
    const { shopId } = await requireOwnerOrManager(request);

    const customers = await prisma.khataCustomer.findMany({
      where: { shopId, balance: { gt: 0 } },
      include: {
        transactions: {
          where: { type: { in: ["debit", "amanat"] } },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    const overdue = customers
      .filter((c) => {
        const lastPayment = c.transactions[0]?.createdAt;
        if (!lastPayment) return true; // never paid, has balance
        const days = Math.floor((now - new Date(lastPayment).getTime()) / dayMs);
        return days >= OVERDUE_DAYS;
      })
      .map((c) => ({
        id: c.id,
        name: c.name,
        phone: c.phone,
        balance: c.balance,
        daysSinceLastPayment: c.transactions[0]
          ? Math.floor((now - new Date(c.transactions[0].createdAt).getTime()) / dayMs)
          : null,
      }));

    const highBalance = customers
      .filter((c) => c.balance >= HIGH_BALANCE_THRESHOLD)
      .map((c) => ({ id: c.id, name: c.name, phone: c.phone, balance: c.balance }))
      .sort((a, b) => b.balance - a.balance);

    const topDebtors = [...customers]
      .sort((a, b) => b.balance - a.balance)
      .slice(0, TOP_DEBTORS_LIMIT)
      .map((c) => ({ id: c.id, name: c.name, phone: c.phone, balance: c.balance }));

    return NextResponse.json({
      overdue,
      highBalance,
      topDebtors,
    });
  } catch (e) {
    if ((e as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((e as Error).message === "FORBIDDEN_KHATA") {
      return NextResponse.json({ error: "Khata is only available to owner and manager" }, { status: 403 });
    }
    console.error("[Khata Alerts GET]", e);
    return NextResponse.json({ error: "Failed to load alerts" }, { status: 500 });
  }
}
