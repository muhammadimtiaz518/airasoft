/**
 * Client-safe staff permission types + defaults (no Prisma / Node APIs).
 * Import this from "use client" components only.
 */

export type StaffFeaturePermissions = {
  pos: boolean;
  discount: boolean;
  priceView: boolean;
  changeSalePrice: boolean;
  creditSale: boolean;
  stockAudit: boolean;
  productEdit: boolean;
  productDelete: boolean;
  imeiEdit: boolean;
  stockEdit: boolean;
  expenseEntry: boolean;
  cashDrawerOpen: boolean;
  cashWithdraw: boolean;
  customerCreate: boolean;
  dealerEntry: boolean;
  invoiceEdit: boolean;
  invoiceDelete: boolean;
  returnProcessing: boolean;
  tasks: boolean;
};

export const STAFF_FEATURE_KEYS = [
  "pos",
  "discount",
  "priceView",
  "changeSalePrice",
  "creditSale",
  "stockAudit",
  "productEdit",
  "productDelete",
  "imeiEdit",
  "stockEdit",
  "expenseEntry",
  "cashDrawerOpen",
  "cashWithdraw",
  "customerCreate",
  "dealerEntry",
  "invoiceEdit",
  "invoiceDelete",
  "returnProcessing",
  "tasks",
] as const satisfies readonly (keyof StaffFeaturePermissions)[];

export function fullStaffFeaturePermissions(): StaffFeaturePermissions {
  return {
    pos: true,
    discount: true,
    priceView: true,
    changeSalePrice: true,
    creditSale: true,
    stockAudit: true,
    productEdit: true,
    productDelete: true,
    imeiEdit: true,
    stockEdit: true,
    expenseEntry: true,
    cashDrawerOpen: true,
    cashWithdraw: true,
    customerCreate: true,
    dealerEntry: true,
    invoiceEdit: true,
    invoiceDelete: true,
    returnProcessing: true,
    tasks: true,
  };
}

export function usesGranularStaffPermissions(role: string): boolean {
  return ["CASHIER", "TECHNICIAN", "SALES"].includes(role);
}

export function bypassesGranularStaffPermissions(role: string): boolean {
  return ["OWNER", "SHOP_ADMIN", "MANAGER"].includes(role);
}

export type StaffPermissionsPayload = StaffFeaturePermissions & {
  version: number;
};

export function permissionsPayload(perms: StaffFeaturePermissions): StaffPermissionsPayload {
  return { ...perms, version: 1 };
}

export function sanitizeStaffFeaturePermissionsInput(
  body: unknown
): Record<string, boolean> | null | undefined {
  if (body === undefined) return undefined;
  if (body === null) return null;
  if (!body || typeof body !== "object" || Array.isArray(body)) return undefined;
  const o = body as Record<string, unknown>;
  const out: Record<string, boolean> = {};
  for (const k of STAFF_FEATURE_KEYS) {
    if (typeof o[k] === "boolean") out[k] = o[k];
  }
  return Object.keys(out).length ? out : undefined;
}
