import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/ai-doctor/apply-fix
 * Admin-approved fix execution. AI cannot modify system directly; this runs only after admin approval.
 * Only whitelisted fix actions are executed (e.g. create index via raw SQL).
 */
export async function POST(request: NextRequest) {
  try {
    await requireSuperAdmin(request);

    const body = await request.json().catch(() => ({}));
    const { reportId, action } = body as { reportId?: string; action?: string };

    if (!reportId || !action) {
      return NextResponse.json({ error: "reportId and action required" }, { status: 400 });
    }

    const report = await prisma.aISystemReport.findUnique({ where: { id: reportId } });
    if (!report) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    // Whitelist: only these actions can be run. No arbitrary AI code.
    const allowedActions: Record<string, () => Promise<void>> = {
      // Example: create index for product name (idempotent-safe)
      create_index_product_name: async () => {
        try {
          await prisma.$executeRawUnsafe(`
            CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);
          `);
        } catch (e) {
          // Index might already exist or table name might be different (e.g. Product -> products)
          console.warn("[AI Doctor] create_index_product_name:", e);
          throw new Error("Index creation failed or already exists.");
        }
      },
      // No-op for "View Fix" only or unsupported suggestions
      view_only: async () => {},
    };

    const fn = allowedActions[action];
    if (!fn) {
      return NextResponse.json(
        { error: "Unknown or disallowed action. Only whitelisted fixes can be applied." },
        { status: 400 }
      );
    }

    await fn();

    return NextResponse.json({
      success: true,
      reportId,
      action,
      message: "Fix applied. Changes require admin approval and are limited to whitelisted actions.",
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Admin required" }, { status: 403 });
    console.error("[AI Doctor Apply Fix]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Apply fix failed" },
      { status: 500 }
    );
  }
}
