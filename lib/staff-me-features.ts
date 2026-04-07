import { getEnabledFeatureCodes } from "@/lib/shop-features";
import { resolveStaffFeaturePermissionsForUserId } from "@/lib/staff-feature-permissions";
import { resolveStaffUiPermissions } from "@/lib/staff-ui-permissions";
import { isStaff } from "@/lib/staff-mode";

export type StaffMeFeatureRow = {
  key: string;
  label: string;
  icon: string;
  enabled: boolean;
  route: string;
  /** Optional UI hint (not sent when absent). */
  badge?: "NEW" | "LOCKED";
};

/**
 * Catalog rows for GET /api/staff/me/features (enabled computed per user/shop).
 */
export async function buildStaffMeFeatures(
  shopId: number,
  userId: number,
  role: string
): Promise<StaffMeFeatureRow[]> {
  const [perms, ui, codes] = await Promise.all([
    resolveStaffFeaturePermissionsForUserId(userId, shopId),
    resolveStaffUiPermissions(shopId, role),
    getEnabledFeatureCodes(shopId),
  ]);

  if (!perms) {
    return [];
  }

  const posShopOn = codes.has("POS");
  const isMgr = role === "MANAGER";
  const canPos = Boolean(perms.pos && posShopOn && ui.canSell !== false);
  const canHistory = Boolean((perms.pos || perms.priceView || isMgr) && ui.canViewHistory !== false);
  const canExpenses = Boolean(perms.expenseEntry);
  const historyRoute = isStaff(role) ? "/staff/history" : "/sales";

  return [
    { key: "pos", label: "Start Sale", icon: "shop", enabled: canPos, route: "/staff/pos" },
    { key: "history", label: "History", icon: "clock", enabled: canHistory, route: historyRoute },
    { key: "expenses", label: "Expenses", icon: "wallet", enabled: canExpenses, route: "/staff/expenses" },
  ];
}
