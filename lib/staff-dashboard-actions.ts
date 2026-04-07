import type { StaffFeaturePermissions } from "@/lib/staff-feature-permissions-shared";

export type StaffDashboardButton = {
  id: string;
  label: string;
  href: string;
  variant: "primary" | "default";
};

/**
 * Build mobile staff home actions from resolved feature permissions + shop staff settings.
 */
export function buildStaffDashboardButtons(
  perms: StaffFeaturePermissions,
  opts: {
    role: string;
    allowStaffStockAudit: boolean;
    allowStaffTaskAccess: boolean;
  }
): StaffDashboardButton[] {
  const { role, allowStaffStockAudit, allowStaffTaskAccess } = opts;
  const isMgr = role === "MANAGER";
  const out: StaffDashboardButton[] = [];

  if (perms.pos) {
    out.push({ id: "new_sale", label: "New Sale", href: "/sales/pos", variant: "primary" });
  }

  if (perms.pos || perms.priceView || isMgr) {
    out.push({ id: "daily_sales", label: "Daily Sales", href: "/reports/sales", variant: "default" });
  }

  if (allowStaffStockAudit && (perms.productEdit || perms.stockEdit || perms.pos || isMgr)) {
    out.push({ id: "stock_check", label: "Manage stock", href: "/stock-audit", variant: "default" });
  }

  if (allowStaffTaskAccess) {
    out.push({ id: "tasks", label: "Tasks", href: "/mobile/tasks", variant: "default" });
  }

  return out;
}
