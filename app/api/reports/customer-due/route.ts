import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireOwnerOrManager } from "@/lib/staff-security";

export const dynamic = "force-dynamic";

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

    const rows = customers.map((c) => ({
      id: c.id,
      customer: c.name,
      balance: c.balance,
      phone: c.phone,
      lastPaymentDate: c.transactions[0]?.createdAt
        ? c.transactions[0].createdAt.toISOString().split("T")[0]
        : null,
    }));

    rows.sort((a, b) => b.balance - a.balance);

    return NextResponse.json(rows);
  } catch (e) {
    if ((e as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((e as Error).message === "FORBIDDEN_KHATA") {
      return NextResponse.json({ error: "Khata access required" }, { status: 403 });
    }
    console.error("[Reports Customer Due]", e);
    return NextResponse.json({ error: "Failed to fetch customer due" }, { status: 500 });
  }
}
