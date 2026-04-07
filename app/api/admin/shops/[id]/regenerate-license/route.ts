import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";
import { generateLicenseKey } from "@/lib/license-key";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/shops/[id]/regenerate-license
 * Generate a new license key for the shop's PENDING license. Keeps status PENDING, activated false.
 * Admin only.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireSuperAdmin(request);
    const shopId = Number((await params).id);
    if (!Number.isInteger(shopId) || shopId < 1) {
      return NextResponse.json({ error: "Invalid shop id" }, { status: 400 });
    }

    const shop = await prisma.shop.findUnique({ where: { id: shopId } });
    if (!shop) {
      return NextResponse.json({ error: "Shop not found" }, { status: 404 });
    }

    const license = await prisma.license.findFirst({
      where: { shopId },
      orderBy: { createdAt: "desc" },
    });
    if (!license) {
      return NextResponse.json({ error: "No license found for this shop" }, { status: 404 });
    }

    let newKey = generateLicenseKey();
    let attempts = 0;
    while (attempts < 30) {
      const exists = await prisma.license.findUnique({ where: { licenseKey: newKey } });
      if (!exists) break;
      newKey = generateLicenseKey();
      attempts++;
    }
    const exists = await prisma.license.findUnique({ where: { licenseKey: newKey } });
    if (exists) {
      return NextResponse.json({ error: "Could not generate unique license key" }, { status: 500 });
    }

    await prisma.license.update({
      where: { id: license.id },
      data: {
        licenseKey: newKey,
        status: "PENDING",
        activated: false,
        deviceId: null,
        activationDate: null,
      },
    });

    return NextResponse.json({ licenseKey: newKey });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Regenerate License]", error);
    return NextResponse.json({ error: "Failed to regenerate license" }, { status: 500 });
  }
}
