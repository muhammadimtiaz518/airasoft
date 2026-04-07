import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPayloadFromRequest } from "@/lib/auth";
import { requireValidShopId } from "@/lib/shop-context";

export const dynamic = "force-dynamic";

const STAFF_BRANDING_ROLES = new Set([
  "STAFF",
  "MANAGER",
  "CASHIER",
  "TECHNICIAN",
  "SALES",
  "OWNER",
  "SHOP_ADMIN",
]);

const GENERAL_DEFAULTS = {
  brandThemeColor: "#14b8a6",
  staffAppName: "",
  shopName: "",
  shopLogo: null as string | null,
};

/**
 * GET /api/staff/shop-branding
 * Safe branding fields for staff mobile shell (no full settings payload).
 */
export async function GET(request: NextRequest) {
  try {
    const payload = await getPayloadFromRequest(request);
    if (!payload?.shopId || payload.shopId <= 0) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const role = String(payload.role ?? "").toUpperCase();
    if (!STAFF_BRANDING_ROLES.has(role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const shopId = await requireValidShopId(request);

    const row = await prisma.systemSettings.findUnique({
      where: { shopId_key: { shopId, key: "general" } },
    });
    const stored =
      row?.value && typeof row.value === "object" && !Array.isArray(row.value)
        ? (row.value as Record<string, unknown>)
        : {};

    const brandThemeColor =
      typeof stored.brandThemeColor === "string" && /^#[0-9A-Fa-f]{3,8}$/.test(stored.brandThemeColor.trim())
        ? stored.brandThemeColor.trim()
        : GENERAL_DEFAULTS.brandThemeColor;
    const staffAppName = typeof stored.staffAppName === "string" ? stored.staffAppName : "";
    const shopName = typeof stored.shopName === "string" ? stored.shopName : "";
    const shopLogo =
      typeof stored.shopLogo === "string" && stored.shopLogo.length > 0 ? stored.shopLogo : null;

    return NextResponse.json({
      brandThemeColor,
      staffAppName: staffAppName.trim(),
      shopName: shopName.trim(),
      shopLogo,
      /** Header line: custom app name, else shop name */
      headerTitle: staffAppName.trim() || shopName.trim() || "Airasoft",
    });
  } catch (e) {
    console.error("shop-branding GET", e);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
