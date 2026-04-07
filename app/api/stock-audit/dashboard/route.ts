import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireOwner } from "@/lib/staff-security";

// GET /api/stock-audit/dashboard - owner dashboard: daily progress, missing phones, pending/resolved issues
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireOwner(request);
    const shopId = await requireShopId(request);

    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date") ?? new Date().toISOString().slice(0, 10);

    const dateObj = new Date(date);

    const tasks = await prisma.stockAuditTask.findMany({
      where: { shopId, date: dateObj },
      include: {
        staff: { select: { id: true, username: true, name: true } },
        items: {
          include: {
            variant: { include: { product: { select: { name: true } } } },
            issues: true,
          },
        },
      },
    });

    let totalIssues = 0;
    let pendingIssues = 0;
    let resolvedIssues = 0;
    const missingPhones: { imei: string; reason: string; product: string; status: string }[] = [];

    for (const task of tasks) {
      for (const item of task.items) {
        for (const issue of item.issues) {
          totalIssues++;
          if (issue.status === "PENDING") pendingIssues++;
          else resolvedIssues++;

          const productName = item.variant
            ? `${item.variant.product.name} (${item.variant.sku})`
            : `${item.usedPhoneBrand} ${item.usedPhoneModel}`.trim();
          missingPhones.push({
            imei: issue.imei,
            reason: issue.reason,
            product: productName,
            status: issue.status,
          });
        }
      }
    }

    const completed = tasks.filter((t) => t.status === "COMPLETED").length;
    const pending = tasks.filter((t) => t.status === "PENDING" || t.status === "IN_PROGRESS").length;
    const pendingInvestigation = tasks.filter((t) => t.status === "PENDING_INVESTIGATION").length;

    return NextResponse.json({
      date,
      tasks,
      summary: {
        totalTasks: tasks.length,
        completed,
        inProgress: pending,
        pendingInvestigation,
        totalIssues,
        pendingIssues,
        resolvedIssues,
      },
      missingPhones,
    });
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if ((error as Error).message === "FORBIDDEN_OWNER_ONLY") {
      return NextResponse.json(
        { error: "Only owners can view the audit dashboard." },
        { status: 403 }
      );
    }
    console.error("[Stock Audit Dashboard GET]", error);
    return NextResponse.json({ error: "Failed to fetch dashboard" }, { status: 500 });
  }
}
