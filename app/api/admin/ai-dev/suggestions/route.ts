import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

export type AISuggestion = {
  id: string;
  title: string;
  description: string;
  reason: string;
  priority: "high" | "medium" | "low";
};

export async function GET(request: NextRequest) {
  try {
    await requireSuperAdmin(request);

    const [shopCount, accessoryProductCount, shopsWithAccessories, bundleCount] = await Promise.all([
      prisma.shop.count({ where: { isActive: true } }),
      prisma.accessoryProduct.count(),
      prisma.shop.count({ where: { isActive: true, accessoryProducts: { some: {} } } }),
      prisma.accessoryBundle.count(),
    ]);

    const suggestions: AISuggestion[] = [];

    if (shopsWithAccessories > 0 && bundleCount === 0) {
      suggestions.push({
        id: "accessory-bundle",
        title: "Enable bundle discount system",
        description: "Many shops sell accessories. Add bundle pricing and discount rules.",
        reason: `${shopsWithAccessories} shop(s) have accessory products but no bundles.`,
        priority: "high",
      });
    }

    if (shopCount > 0) {
      suggestions.push({
        id: "whatsapp-invoice",
        title: "WhatsApp invoice sharing",
        description: "Send invoices via WhatsApp from POS or sale screen.",
        reason: "Common request for retail shops.",
        priority: "high",
      });
      suggestions.push({
        id: "stock-expiry",
        title: "Stock expiry alerts",
        description: "Alert when inventory is near or past expiry.",
        reason: "Reduces dead stock.",
        priority: "high",
      });
    }

    suggestions.push({
      id: "loyalty-points",
      title: "Loyalty points system",
      description: "Award points on purchases; redeem for discounts.",
      reason: "Increases repeat purchases.",
      priority: "medium",
    });

    return NextResponse.json(suggestions);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    console.error("[Admin AI Dev Suggestions]", error);
    return NextResponse.json({ error: "Failed to fetch suggestions" }, { status: 500 });
  }
}
