import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";
import { generateLicenseKey } from "@/lib/license-key";
import { getDaysForDurationType } from "@/lib/subscription";
import { computeLicenseStatus } from "@/lib/license-renewal";

export const dynamic = "force-dynamic";

const VALID_DURATIONS = ["MONTH_1", "MONTHS_3", "MONTHS_6", "YEAR_1", "YEARS_2", "LIFETIME"] as const;

/**
 * GET /api/admin/licenses
 * List all licenses with shop. Admin only.
 */
export async function GET(request: NextRequest) {
  try {
    await requireSuperAdmin(request);

    const licenses = await prisma.license.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        shop: { select: { id: true, name: true } },
      },
    });

    const withStatus = licenses.map((lic) => {
      const status =
        lic.status === "BLOCKED"
          ? "BLOCKED"
          : computeLicenseStatus(lic.expiryDate);
      return { ...lic, status };
    });

    return NextResponse.json(withStatus);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Admin Licenses GET]", error);
    return NextResponse.json({ error: "Failed to fetch licenses" }, { status: 500 });
  }
}

/**
 * POST /api/admin/licenses
 * Generate a new license key. Admin only.
 * Body: { shopId?, durationType } -> durationType = MONTH_1 | MONTHS_3 | MONTHS_6 | YEAR_1 | YEARS_2 | LIFETIME
 */
export async function POST(request: NextRequest) {
  try {
    await requireSuperAdmin(request);

    const body = await request.json().catch(() => ({}));
    const { shopId, durationType } = body;

    const dur = durationType && VALID_DURATIONS.includes(durationType as (typeof VALID_DURATIONS)[number])
      ? durationType
      : "YEAR_1";

    if (shopId != null) {
      const shop = await prisma.shop.findUnique({ where: { id: Number(shopId) } });
      if (!shop) {
        return NextResponse.json({ error: "Shop not found" }, { status: 400 });
      }
    }

    let expiryDate: Date | null = null;
    if (dur !== "LIFETIME") {
      const days = getDaysForDurationType(dur);
      if (days > 0) {
        expiryDate = new Date();
        expiryDate.setDate(expiryDate.getDate() + days);
        expiryDate.setHours(0, 0, 0, 0);
      }
    }

    let key = generateLicenseKey();
    let exists = await prisma.license.findUnique({ where: { licenseKey: key } });
    let attempts = 0;
    while (exists && attempts < 20) {
      key = generateLicenseKey();
      exists = await prisma.license.findUnique({ where: { licenseKey: key } });
      attempts++;
    }
    if (exists) {
      return NextResponse.json({ error: "Could not generate unique key" }, { status: 500 });
    }

    const license = await prisma.license.create({
      data: {
        licenseKey: key,
        shopId: shopId != null ? Number(shopId) : null,
        expiryDate,
        status: "PENDING",
        activated: false,
      },
      include: {
        shop: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json(license);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Admin Licenses POST]", error);
    return NextResponse.json({ error: "Failed to generate license" }, { status: 500 });
  }
}
