import { prisma } from "@/lib/prisma";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getPayloadFromRequest } from "@/lib/auth";
import { getStaffSettings, type StaffSettings } from "@/lib/staff-settings";
import { getGlobalShopControls, type GlobalShopControls } from "@/lib/global-shop-controls";
import {
  type StaffFeaturePermissions,
  STAFF_FEATURE_KEYS,
  fullStaffFeaturePermissions,
  usesGranularStaffPermissions,
  bypassesGranularStaffPermissions,
  sanitizeStaffFeaturePermissionsInput,
  type StaffPermissionsPayload,
  permissionsPayload,
} from "@/lib/staff-feature-permissions-shared";

export type { StaffFeaturePermissions, StaffPermissionsPayload } from "@/lib/staff-feature-permissions-shared";
export {
  STAFF_FEATURE_KEYS,
  fullStaffFeaturePermissions,
  usesGranularStaffPermissions,
  bypassesGranularStaffPermissions,
  sanitizeStaffFeaturePermissionsInput,
  permissionsPayload,
} from "@/lib/staff-feature-permissions-shared";

async function getShopStaffPermissionsBlob(shopId: number): Promise<Record<string, unknown>> {
  try {
    const row = await prisma.systemSettings.findUnique({
      where: { shopId_key: { shopId, key: "staffPermissions" } },
    });
    const v = row?.value;
    if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>;
  } catch {
    // ignore
  }
  return {};
}

function blobBool(blob: Record<string, unknown>, key: string, defaultVal: boolean): boolean {
  return typeof blob[key] === "boolean" ? (blob[key] as boolean) : defaultVal;
}

function buildLegacyFromShop(settings: StaffSettings, blob: Record<string, unknown>): StaffFeaturePermissions {
  const productEdit =
    blobBool(blob, "allowProductEdit", false) || blobBool(blob, "allowInventoryEdit", false);
  const dealerEntry =
    blobBool(blob, "allowDealerSale", false) || blobBool(blob, "allowDealerPaymentEntry", false);
  const tasks =
    blobBool(blob, "allowStaffTaskAccess", false) || blobBool(blob, "allowStaffTaskAssignment", false);

  return {
    pos: settings.allowStaffPosSale && blobBool(blob, "allowPosSale", false),
    discount: blobBool(blob, "allowDiscount", false),
    priceView: settings.allowStaffViewSalePrice && blobBool(blob, "allowPriceView", false),
    changeSalePrice: blobBool(blob, "allowChangeSalePrice", false),
    creditSale: blobBool(blob, "allowCreditSale", false),
    stockAudit: settings.allowStaffStockAudit && blobBool(blob, "allowStockAudit", false),
    productEdit,
    productDelete: blobBool(blob, "allowProductDelete", false),
    imeiEdit: blobBool(blob, "allowIMEIEdit", false),
    stockEdit: productEdit,
    expenseEntry: blobBool(blob, "allowExpenseEntry", false),
    cashDrawerOpen: blobBool(blob, "allowCashDrawerOpen", false),
    cashWithdraw: blobBool(blob, "allowCashWithdraw", false),
    customerCreate: blobBool(blob, "allowCustomerCreate", false),
    dealerEntry,
    invoiceEdit: blobBool(blob, "allowInvoiceEdit", false),
    invoiceDelete: blobBool(blob, "allowInvoiceDelete", false),
    returnProcessing: blobBool(blob, "allowReturnProcessing", false),
    tasks,
  };
}

function applyGlobalControls(perm: StaffFeaturePermissions, g: GlobalShopControls): StaffFeaturePermissions {
  return {
    ...perm,
    pos: g.enablePosSystem && perm.pos,
    discount: g.enableDiscountSystem && perm.discount,
    priceView: g.enablePriceVisibility && perm.priceView,
    stockAudit: g.enableStockAudit && perm.stockAudit,
    tasks: g.enableTasks && perm.tasks,
    expenseEntry: g.enableExpenseSystem && perm.expenseEntry,
  };
}

function parseStored(raw: unknown): Partial<StaffFeaturePermissions> | null {
  if (raw === null) return {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const out: Partial<StaffFeaturePermissions> = {};
  for (const k of STAFF_FEATURE_KEYS) {
    if (typeof o[k] === "boolean") (out as Record<string, boolean>)[k] = o[k] as boolean;
  }
  return out;
}

function mergePartial(
  base: StaffFeaturePermissions,
  partial: Partial<StaffFeaturePermissions> | null
): StaffFeaturePermissions {
  if (!partial || Object.keys(partial).length === 0) return base;
  const out: StaffFeaturePermissions = { ...base };
  for (const k of STAFF_FEATURE_KEYS) {
    const pk = partial[k];
    if (typeof pk === "boolean") (out as Record<string, boolean>)[k] = pk;
  }
  if (typeof partial.productEdit === "boolean") out.stockEdit = partial.productEdit;
  return out;
}

export async function resolveStaffFeaturePermissions(
  shopId: number,
  role: string,
  storedJson: unknown | null | undefined
): Promise<StaffFeaturePermissions> {
  const [demoRow, globals, shopBlob, settings] = await Promise.all([
    prisma.shop.findUnique({ where: { id: shopId }, select: { isDemo: true } }),
    getGlobalShopControls(shopId),
    getShopStaffPermissionsBlob(shopId),
    getStaffSettings(shopId),
  ]);

  if (demoRow?.isDemo) {
    return applyGlobalControls(fullStaffFeaturePermissions(), globals);
  }

  if (bypassesGranularStaffPermissions(role)) {
    return applyGlobalControls(fullStaffFeaturePermissions(), globals);
  }
  if (!usesGranularStaffPermissions(role)) {
    return applyGlobalControls(fullStaffFeaturePermissions(), globals);
  }

  const legacy = buildLegacyFromShop(settings, shopBlob);
  const partial = parseStored(storedJson);
  if (partial === null) return applyGlobalControls(legacy, globals);
  return applyGlobalControls(mergePartial(legacy, partial), globals);
}

export async function resolveStaffFeaturePermissionsForUserId(
  userId: number,
  shopId: number
): Promise<StaffFeaturePermissions | null> {
  const user = await prisma.user.findFirst({
    where: { id: userId, shopId },
    select: { role: true, staffFeaturePermissions: true },
  });
  if (!user) return null;
  return resolveStaffFeaturePermissions(shopId, user.role, user.staffFeaturePermissions);
}

type PermissionKey = keyof StaffFeaturePermissions;

export async function assertStaffFeaturePermission(
  request: NextRequest,
  shopId: number,
  key: PermissionKey
): Promise<NextResponse | null> {
  const payload = await getPayloadFromRequest(request);
  if (!payload) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (bypassesGranularStaffPermissions(payload.role)) {
    return null;
  }
  const perms = await resolveStaffFeaturePermissionsForUserId(payload.userId, shopId);
  if (!perms) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!perms[key]) {
    return NextResponse.json(
      { error: `This action requires permission: ${String(key)}` },
      { status: 403 }
    );
  }
  return null;
}

export async function requirePosAccess(
  request: NextRequest,
  shopId: number
): Promise<NextResponse | null> {
  return assertStaffFeaturePermission(request, shopId, "pos");
}
