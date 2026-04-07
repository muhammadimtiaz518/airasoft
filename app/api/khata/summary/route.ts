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

/**
 * GET /api/khata/summary
 * Active khata: total outstanding (sum balance where balance > 0), count of customers with balance > 0.
 */
export async function GET(request: NextRequest) {
  try {
    const { shopId } = await requireOwnerOrManager(request);

    const [sumResult, activeCustomers] = await Promise.all([
      prisma.khataCustomer.aggregate({
        where: { shopId, balance: { gt: 0 } },
        _sum: { balance: true },
      }),
      prisma.khataCustomer.count({
        where: { shopId, balance: { gt: 0 } },
      }),
    ]);

    const totalDue = sumResult._sum.balance ?? 0;

    return NextResponse.json({
      totalDue,
      activeCustomerCount: activeCustomers,
    });
  } catch (e) {
    if ((e as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((e as Error).message === "FORBIDDEN_KHATA") {
      return NextResponse.json({ error: "Khata is only available to owner and manager" }, { status: 403 });
    }
    console.error("[Khata Summary GET]", e);
    return NextResponse.json({ error: (e as Error).message || "Failed" }, { status: 500 });
  }
}
