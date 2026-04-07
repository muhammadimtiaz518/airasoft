import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireShopId } from "@/lib/shop-context";
import { runAIBrain } from "@/lib/ai-brain";

export const dynamic = "force-dynamic";

/**
 * AI Enterprise Insights - Level-12 Brain
 * Returns comprehensive AI analysis for dashboard
 */
export async function GET(request: NextRequest) {
  try {
    const shopId = await requireShopId(request);
    const result = await runAIBrain(prisma, shopId);
    return NextResponse.json(result);
  } catch (error) {
    if ((error as Error).message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[AI Enterprise]", error);
    return NextResponse.json(
      { error: "Failed to fetch AI insights" },
      { status: 500 }
    );
  }
}
