/**
 * Centralized dynamic module configuration for Airasoft ERP.
 * Role-based: OWNER (all), MANAGER (restricted), STAFF (POS only).
 *
 * Automatic module discovery: add a new object to MODULES array below;
 * the sidebar will render it automatically (no component changes).
 * Optional: extend with a /modules folder convention later via getModulesForRole.
 */

export type ModuleRole = "OWNER" | "SHOP_ADMIN" | "MANAGER" | "STAFF" | "CASHIER" | "TECHNICIAN" | "SALES";

export type ModuleItem = {
  label: string;
  route: string;
};

export type AppModule = {
  id: string;
  title: string;
  /** Lucide icon name (e.g. "LayoutDashboard", "Package") */
  icon: string;
  /** Roles that can see this module. OWNER/SHOP_ADMIN see all when combined with featureCode. */
  role: ModuleRole[];
  /** Optional: hide unless plan has this feature (e.g. "POS", "USED_MOBILES") */
  featureCode?: string;
  items: ModuleItem[];
};

function defineModule(mod: AppModule): AppModule {
  return mod;
}

/**
 * Central module registry. Add new modules here for automatic sidebar discovery.
 * Single source of truth for navigation.
 */
export const MODULES: AppModule[] = [
  defineModule({
    id: "dashboard",
    title: "Dashboard",
    icon: "LayoutDashboard",
    role: ["OWNER", "SHOP_ADMIN", "MANAGER", "STAFF", "CASHIER", "TECHNICIAN", "SALES"],
    items: [{ label: "AI Profit Dashboard", route: "/dashboard" }],
  }),

  defineModule({
    id: "pos",
    title: "POS",
    icon: "ShoppingCart",
    role: ["OWNER", "SHOP_ADMIN", "MANAGER", "STAFF", "CASHIER", "SALES"],
    featureCode: "POS",
    items: [
      { label: "POS Sale", route: "/pos" },
      { label: "Quick Sale", route: "/quick-sale" },
      { label: "Sale History", route: "/sales" },
      { label: "Returns", route: "/sales/returns" },
    ],
  }),

  defineModule({
    id: "sales",
    title: "Sales",
    icon: "Receipt",
    role: ["OWNER", "SHOP_ADMIN", "MANAGER"],
    featureCode: "POS",
    items: [
      { label: "List", route: "/sales" },
      { label: "New Sale", route: "/sales/new" },
      { label: "Dealer Bulk Sale", route: "/sales/dealer-bulk" },
      { label: "Sales Reports", route: "/sales/reports" },
    ],
  }),

  defineModule({
    id: "purchase",
    title: "Purchase",
    icon: "Truck",
    role: ["OWNER", "SHOP_ADMIN", "MANAGER"],
    items: [{ label: "Purchase", route: "/purchase" }],
  }),

  defineModule({
    id: "inventory",
    title: "Inventory",
    icon: "Package",
    role: ["OWNER", "SHOP_ADMIN", "MANAGER"],
    items: [
      { label: "Stock", route: "/inventory" },
      { label: "Products", route: "/products" },
      { label: "Categories", route: "/categories" },
      { label: "Brands", route: "/brands" },
      { label: "Stock Transfer", route: "/inventory/stock-transfer" },
      { label: "Stock Audit", route: "/stock-audit" },
      { label: "Audit (Quick)", route: "/inventory/audit" },
      { label: "Sale Price Check", route: "/sale-price-check" },
      { label: "Exchange Stock", route: "/exchange-stock" },
    ],
  }),

  defineModule({
    id: "accessories",
    title: "Accessories",
    icon: "Boxes",
    role: ["OWNER", "SHOP_ADMIN", "MANAGER"],
    items: [
      { label: "List", route: "/accessories" },
      { label: "Add Accessory", route: "/accessories/new" },
      { label: "Accessory Stock", route: "/inventory/accessories" },
    ],
  }),

  defineModule({
    id: "used-phones",
    title: "Used Phones",
    icon: "Smartphone",
    role: ["OWNER", "SHOP_ADMIN", "MANAGER"],
    featureCode: "USED_MOBILES",
    items: [
      { label: "List", route: "/used-phones" },
      { label: "Intake", route: "/used-phones/intake" },
      { label: "Blacklisted IMEIs", route: "/used-phones/blacklist" },
      { label: "IMEI History", route: "/used-phones/imei-history" },
    ],
  }),

  defineModule({
    id: "repairs",
    title: "Repairs",
    icon: "Wrench",
    role: ["OWNER", "SHOP_ADMIN", "MANAGER", "TECHNICIAN"],
    items: [
      { label: "List", route: "/repairs" },
      { label: "New Repair", route: "/repairs/new" },
    ],
  }),

  defineModule({
    id: "warranty",
    title: "Warranty",
    icon: "ShieldCheck",
    role: ["OWNER", "SHOP_ADMIN", "MANAGER"],
    items: [
      { label: "Overview", route: "/warranty" },
      { label: "Warranty Check", route: "/warranty/check" },
      { label: "Warranty Claims", route: "/warranty/claims" },
    ],
  }),

  defineModule({
    id: "customers",
    title: "Customers",
    icon: "Users",
    role: ["OWNER", "SHOP_ADMIN", "MANAGER", "STAFF", "CASHIER", "SALES"],
    items: [{ label: "Customers", route: "/customers" }],
  }),

  defineModule({
    id: "dealers",
    title: "Dealers",
    icon: "UserCircle",
    role: ["OWNER", "SHOP_ADMIN", "MANAGER"],
    featureCode: "USED_MOBILES",
    items: [
      { label: "List", route: "/dealers" },
      { label: "New Dealer", route: "/dealers/new" },
      { label: "Record Payment", route: "/dealer-payments" },
      { label: "Dealer Returns", route: "/dealer-returns" },
    ],
  }),

  defineModule({
    id: "suppliers",
    title: "Suppliers",
    icon: "Building2",
    role: ["OWNER", "SHOP_ADMIN", "MANAGER"],
    items: [{ label: "Suppliers", route: "/suppliers" }],
  }),

  defineModule({
    id: "accounts",
    title: "Accounts",
    icon: "BookOpen",
    role: ["OWNER", "SHOP_ADMIN", "MANAGER"],
    items: [
      { label: "Accounts", route: "/accounts" },
      { label: "Chart of Accounts", route: "/accounts/chart" },
      { label: "New Journal Entry", route: "/journal/new" },
      { label: "Ledger Entry", route: "/ledger-entry" },
      { label: "Ledger View", route: "/ledger-view" },
    ],
  }),

  defineModule({
    id: "reports",
    title: "Reports",
    icon: "BarChart3",
    role: ["OWNER", "SHOP_ADMIN", "MANAGER"],
    featureCode: "ADVANCED_REPORTS",
    items: [
      { label: "Overview", route: "/reports" },
      { label: "Daily Sales", route: "/reports/sales" },
      { label: "Profit", route: "/reports/profit" },
      { label: "Stock Value", route: "/reports/stock-value" },
      { label: "Dead Stock", route: "/reports/dead-stock" },
      { label: "Stock Summary", route: "/reports/stock-summary" },
      { label: "Customer Due", route: "/reports/customer-due" },
      { label: "Supplier Due", route: "/reports/supplier-due" },
      { label: "Receivable Aging", route: "/reports/receivable-aging" },
      { label: "Daily Closing", route: "/reports/daily-closing" },
      { label: "Warranty", route: "/reports/warranty" },
      { label: "Accessories", route: "/reports/accessories" },
      { label: "Dealers", route: "/reports/dealers" },
      { label: "Dealer Sales", route: "/reports/dealer-sales" },
      { label: "Dealer Outstanding", route: "/reports/dealer-outstanding" },
      { label: "Used Phone Profit", route: "/reports/used-phone-profit" },
      { label: "IMEI Profit", route: "/reports/imei-profit" },
      { label: "Top Profit Models", route: "/reports/top-profit-models" },
      { label: "Trial Balance", route: "/reports/trial-balance" },
      { label: "Profit & Loss", route: "/reports/profit-loss" },
      { label: "Balance Sheet", route: "/reports/balance-sheet" },
      { label: "Cash Flow", route: "/reports/cash-flow" },
      { label: "Audit", route: "/reports/audit" },
      { label: "AI Daily", route: "/reports/ai-daily" },
    ],
  }),

  defineModule({
    id: "islamic-finance",
    title: "Islamic Finance",
    icon: "Heart",
    role: ["OWNER", "SHOP_ADMIN", "MANAGER"],
    items: [
      { label: "Charity / Sadaqah", route: "/accounting/charity" },
      { label: "Zakat Report", route: "/reports/zakat" },
      { label: "Charity Report", route: "/reports/charity" },
    ],
  }),

  defineModule({
    id: "lucky-draw",
    title: "Lucky Draw",
    icon: "Gift",
    role: ["OWNER", "SHOP_ADMIN", "MANAGER"],
    featureCode: "LUCKY_DRAW",
    items: [
      { label: "Campaigns", route: "/marketing/lucky-draw" },
      { label: "Create Campaign", route: "/marketing/lucky-draw/create" },
      { label: "Token Pool", route: "/marketing/lucky-draw/tokens" },
      { label: "Prizes", route: "/marketing/lucky-draw/prizes" },
      { label: "Draw Event", route: "/marketing/lucky-draw/draw" },
      { label: "Winners", route: "/marketing/lucky-draw/winners" },
      { label: "Analytics", route: "/marketing/lucky-draw/analytics" },
      { label: "Live", route: "/marketing/lucky-draw/live" },
      { label: "Verify", route: "/marketing/lucky-draw/verify" },
    ],
  }),

  defineModule({
    id: "ai",
    title: "AI Intelligence",
    icon: "Brain",
    role: ["OWNER", "SHOP_ADMIN", "MANAGER"],
    items: [{ label: "AI Dashboard", route: "/ai/dashboard" }],
  }),

  defineModule({
    id: "staff",
    title: "Staff",
    icon: "UsersRound",
    role: ["OWNER", "SHOP_ADMIN", "MANAGER"],
    featureCode: "STAFF_MANAGEMENT",
    items: [
      { label: "List", route: "/staff" },
      { label: "Add Staff", route: "/staff/new" },
      { label: "Permissions", route: "/staff/permissions" },
      { label: "Attendance", route: "/staff/attendance" },
      { label: "Activity", route: "/staff/activity" },
      { label: "Tasks", route: "/staff/tasks" },
      { label: "Performance", route: "/staff/performance" },
      { label: "Leaderboard", route: "/staff/leaderboard" },
      { label: "Monthly Report", route: "/staff/monthly-report" },
      { label: "AI Monitoring", route: "/staff/monitoring" },
      { label: "Activity History", route: "/dashboard/staff/activity" },
      { label: "Attendance History", route: "/dashboard/staff/attendance" },
      { label: "Commission", route: "/dashboard/staff/commission" },
    ],
  }),

  defineModule({
    id: "inventory-control",
    title: "Inventory Control",
    icon: "ClipboardList",
    role: ["OWNER", "SHOP_ADMIN", "MANAGER"],
    items: [
      { label: "Dashboard", route: "/inventory-control" },
      { label: "Quick Audit", route: "/inventory-control/audit" },
      { label: "Print New Stock", route: "/inventory-control/print-new-stock" },
      { label: "Print Used Stock", route: "/inventory-control/print-used-stock" },
    ],
  }),

  defineModule({
    id: "system",
    title: "System",
    icon: "Settings",
    role: ["OWNER", "SHOP_ADMIN"],
    items: [
      { label: "Settings", route: "/settings" },
      { label: "Backup & Restore", route: "/settings/backup" },
    ],
  }),
];

/** Resolve modules for a role. OWNER/SHOP_ADMIN see all (subject to featureCode). STAFF sees only POS + Dashboard. */
export function getModulesForRole(role: string | null, enabledFeatures: Set<string> | null): AppModule[] {
  const normalizedRole = (role ?? "") as ModuleRole;
  const isOwnerOrAdmin = normalizedRole === "OWNER" || normalizedRole === "SHOP_ADMIN";
  const hasFeature = (code: string | undefined) => !code || (enabledFeatures != null && enabledFeatures.has(code));

  return MODULES.filter((mod) => {
    if (mod.role.indexOf(normalizedRole) === -1 && !isOwnerOrAdmin) return false;
    if (normalizedRole === "STAFF" || normalizedRole === "CASHIER" || normalizedRole === "SALES") {
      const staffAllowed = ["dashboard", "pos", "customers"];
      if (!staffAllowed.includes(mod.id)) return false;
    }
    if (normalizedRole === "MANAGER" && mod.id === "system") return false;
    return hasFeature(mod.featureCode);
  });
}

/** All unique routes from all modules (for report) */
export function getAllModuleRoutes(): string[] {
  const set = new Set<string>();
  MODULES.forEach((m) => m.items.forEach((i) => set.add(i.route)));
  return Array.from(set);
}

/** Total module count */
export function getTotalModuleCount(): number {
  return MODULES.length;
}
