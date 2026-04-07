import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPayloadFromRequest } from "@/lib/auth";
import {
  type StaffUiPermissions,
  type StaffUiPermissionKey,
  defaultStaffUiPermissions,
  bypassesStaffUiControls,
  STAFF_UI_PERMISSION_KEYS,
  fullStaffUiPermissionsForBypass,
} from "@/lib/staff-ui-permissions-shared";

export type { StaffUiPermissions, StaffUiPermissionKey } from "@/lib/staff-ui-permissions-shared";
export {
  defaultStaffUiPermissions,
  bypassesStaffUiControls,
  STAFF_UI_PERMISSION_KEYS,
  fullStaffUiPermissionsForBypass,
} from "@/lib/staff-ui-permissions-shared";

const SETTINGS_KEY = "staffUiFeatureControl" as const;

async function getStoredStaffUiPermissions(shopId: number): Promise<Partial<StaffUiPermissions>> {
  try {
    const row = await prisma.systemSettings.findUnique({
      where: { shopId_key: { shopId, key: SETTINGS_KEY } },
    });
    const v = row?.value;
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    const o = v as Record<string, unknown>;
    const out: Partial<StaffUiPermissions> = {};
    for (const k of STAFF_UI_PERMISSION_KEYS) {
      if (typeof o[k] === "boolean") (out as Record<string, boolean>)[k] = o[k] as boolean;
    }
    return out;
  } catch {
    return {};
  }
}

export async function resolveStaffUiPermissions(shopId: number, role: string): Promise<StaffUiPermissions> {
  if (bypassesStaffUiControls(role)) {
    return fullStaffUiPermissionsForBypass();
  }
  const base = defaultStaffUiPermissions();
  const stored = await getStoredStaffUiPermissions(shopId);
  return { ...base, ...stored };
}

/** Whether API responses may include cost / purchase fields for this caller. */
export async function staffMayViewCostPrice(request: NextRequest, shopId: number): Promise<boolean> {
  const payload = await getPayloadFromRequest(request);
  if (!payload) return false;
  const ui = await resolveStaffUiPermissions(shopId, payload.role);
  return ui.canViewCostPrice === true;
}

/**
 * Enforce shop UI toggles for non-owner roles. Returns a NextResponse error or null if allowed.
 */
export async function assertStaffUiPermission(
  request: NextRequest,
  shopId: number,
  key: StaffUiPermissionKey
): Promise<NextResponse | null> {
  const payload = await getPayloadFromRequest(request);
  if (!payload) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (bypassesStaffUiControls(payload.role)) {
    return null;
  }
  const ui = await resolveStaffUiPermissions(shopId, payload.role);
  if (!ui[key]) {
    return NextResponse.json({ error: "This action is disabled for staff by your shop admin." }, { status: 403 });
  }
  return null;
}
