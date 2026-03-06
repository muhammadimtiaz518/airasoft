/** Staff roles for shop-level users */
export const STAFF_ROLES = ["OWNER", "MANAGER", "CASHIER", "TECHNICIAN", "SALES"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

/** Modules that can have permissions */
export const MODULES = ["POS", "Sales", "Purchase", "Inventory", "Reports", "Settings"] as const;
export type Module = (typeof MODULES)[number];

/** Default permissions per role: module -> canAccess */
const ROLE_PERMISSIONS: Record<StaffRole, Record<Module, boolean>> = {
  OWNER: { POS: true, Sales: true, Purchase: true, Inventory: true, Reports: true, Settings: true },
  MANAGER: { POS: true, Sales: true, Purchase: true, Inventory: true, Reports: true, Settings: false },
  CASHIER: { POS: true, Sales: true, Purchase: false, Inventory: false, Reports: false, Settings: false },
  TECHNICIAN: { POS: false, Sales: false, Purchase: false, Inventory: true, Reports: false, Settings: false },
  SALES: { POS: true, Sales: true, Purchase: false, Inventory: true, Reports: true, Settings: false },
};

export function hasPermission(role: string, module: Module): boolean {
  const r = role as StaffRole;
  if (STAFF_ROLES.includes(r)) {
    return ROLE_PERMISSIONS[r][module] ?? false;
  }
  // SUPER_ADMIN, SHOP_ADMIN have full access
  if (role === "SUPER_ADMIN" || role === "SHOP_ADMIN") return true;
  return false;
}

export function isOwnerOrManager(role: string): boolean {
  return role === "OWNER" || role === "MANAGER" || role === "SUPER_ADMIN" || role === "SHOP_ADMIN";
}
