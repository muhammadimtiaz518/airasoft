import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/ai-dev/generate
 * Accepts a prompt and returns simulated "generated" feature (placeholder).
 * In production, wire this to OpenAI or another LLM API.
 */
export async function POST(request: NextRequest) {
  try {
    await requireSuperAdmin(request);

    const body = await request.json().catch(() => ({}));
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";

    if (!prompt) {
      return NextResponse.json(
        { error: "Prompt is required" },
        { status: 400 }
      );
    }

    // Placeholder: return a structured response as if AI generated it.
    // Replace with actual LLM call when integrating OpenAI etc.
    const featureId = `feature-${Date.now()}`;
    const title = prompt.slice(0, 60) + (prompt.length > 60 ? "…" : "");
    const summary = `Generated feature based on: "${prompt}". This is a preview. No code has been executed. Integrate an AI API (e.g. OpenAI) to generate real code and modules.`;
    const generatedCode = `// Generated for: ${prompt}\n// Module placeholder - connect AI API for real generation.\n\nexport function initFeature() {\n  // Feature implementation would go here\n  return { status: "pending_admin_approval" };\n}\n`;

    return NextResponse.json({
      featureId,
      title,
      summary,
      prompt,
      generatedCode,
      files: [
        { path: "lib/features/generated-module.ts", content: generatedCode },
      ],
      createdAt: new Date().toISOString(),
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Admin AI Dev Generate]", error);
    return NextResponse.json(
      { error: "Failed to generate" },
      { status: 500 }
    );
  }
}
