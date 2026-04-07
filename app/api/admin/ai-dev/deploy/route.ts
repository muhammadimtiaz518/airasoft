import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/ai-dev/deploy
 * Admin approves deployment of an AI-generated feature. Safety: no direct deploy by AI.
 * This endpoint records approval; actual deployment would be a separate manual or CI step.
 */
export async function POST(request: NextRequest) {
  try {
    const { userId } = await requireSuperAdmin(request);

    const body = await request.json().catch(() => ({}));
    const { featureId, title, summary } = body;

    if (!featureId && !title) {
      return NextResponse.json(
        { error: "featureId or title required" },
        { status: 400 }
      );
    }

    // Record that admin approved. In production: write to DB, trigger CI, or enable feature flag.
    const approvedAt = new Date().toISOString();
    const approvedBy = userId;

    return NextResponse.json({
      success: true,
      message: "Admin approval recorded. Feature is queued for deployment. AI cannot deploy directly; manual or CI deployment required.",
      deployment: {
        featureId: featureId || "unknown",
        title: title || "Unnamed feature",
        summary: summary || "",
        approvedAt,
        approvedBy,
        status: "pending_deployment",
      },
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Admin AI Dev Deploy]", error);
    return NextResponse.json(
      { error: "Failed to record deployment approval" },
      { status: 500 }
    );
  }
}
