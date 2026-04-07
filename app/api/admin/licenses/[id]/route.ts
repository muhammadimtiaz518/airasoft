import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/admin-context";
import { getDaysForDurationType } from "@/lib/subscription";
import {
  computeNewExpiry,
  computeLicenseStatus,
  RENEWAL_DURATION_OPTIONS,
  type RenewalDurationType,
} from "@/lib/license-renewal";

export const dynamic = "force-dynamic";

const VALID_DURATIONS = RENEWAL_DURATION_OPTIONS.map((o) => o.value);

/**
 * PATCH /api/admin/licenses/[id]
 * Update license: assign shop, extend expiry (addDays or durationType), set status, or BLOCKED. Admin only.
 * Body: { shopId?, expiryDate?, addDays?, durationType?, status? }
 * - durationType: MONTH_1 | MONTHS_3 | MONTHS_6 | YEAR_1 | YEARS_2 | LIFETIME for renewal (sets renewedAt, syncs shop).
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireSuperAdmin(request);

    const id = Number((await params).id);
    if (!id || !Number.isInteger(id)) {
      return NextResponse.json({ error: "Invalid license id" }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const { shopId, expiryDate, addDays, durationType, status, deviceId: _deviceId } = body;
    // One-device-per-license: license transfer / device change is not allowed.
    if (_deviceId !== undefined) {
      return NextResponse.json(
        { error: "License transfer between devices is not allowed. Create a new license for the new device." },
        { status: 400 }
      );
    }

    const license = await prisma.license.findUnique({ where: { id }, include: { shop: true } });
    if (!license) {
      return NextResponse.json({ error: "License not found" }, { status: 404 });
    }

    const updates: {
      shopId?: number | null;
      expiryDate?: Date | null;
      status?: string;
      renewedAt?: Date | null;
    } = {};

    if (shopId !== undefined) {
      if (shopId == null) {
        updates.shopId = null;
      } else {
        const shop = await prisma.shop.findUnique({ where: { id: Number(shopId) } });
        if (!shop) return NextResponse.json({ error: "Shop not found" }, { status: 400 });
        updates.shopId = Number(shopId);
      }
    }

    if (expiryDate !== undefined) {
      updates.expiryDate = expiryDate ? new Date(expiryDate) : null;
    } else if (durationType && VALID_DURATIONS.includes(durationType as RenewalDurationType)) {
      const newExpiry = computeNewExpiry(license.expiryDate, durationType);
      updates.expiryDate = newExpiry;
      updates.status = newExpiry == null ? "ACTIVE" : computeLicenseStatus(newExpiry);
      updates.renewedAt = new Date();
    } else if (typeof addDays === "number" && addDays > 0) {
      const base =
        license.expiryDate && license.expiryDate > new Date() ? license.expiryDate : new Date();
      const end = new Date(base);
      end.setDate(end.getDate() + addDays);
      end.setHours(0, 0, 0, 0);
      updates.expiryDate = end;
      updates.status = computeLicenseStatus(end);
      updates.renewedAt = new Date();
    }

    if (status !== undefined && ["PENDING", "ACTIVE", "EXPIRING", "EXPIRED", "BLOCKED"].includes(status)) {
      updates.status = status;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No updates provided" }, { status: 400 });
    }

    const updated = await prisma.license.update({
      where: { id },
      data: updates,
      include: {
        shop: { select: { id: true, name: true } },
      },
    });

    if (updated.shopId != null && (updates.expiryDate !== undefined || updates.status !== undefined)) {
      const subEnd = updated.expiryDate;
      const subStatus =
        subEnd == null ? "ACTIVE" : subEnd < new Date() ? "EXPIRED" : updated.status === "EXPIRING" ? "ACTIVE" : "ACTIVE";
      await prisma.shop.update({
        where: { id: updated.shopId },
        data: {
          subscriptionEndDate: subEnd,
          subscriptionStatus: subStatus === "EXPIRED" ? "EXPIRED" : "ACTIVE",
        },
      }).catch(() => {});
    }

    return NextResponse.json(updated);
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unauthorized";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
    console.error("[Admin Licenses PATCH]", error);
    return NextResponse.json({ error: "Failed to update license" }, { status: 500 });
  }
}
