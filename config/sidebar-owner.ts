/**
 * Shop-owner sidebar configuration for Airasoft ERP.
 * All existing app routes are reconnected here. Role-based visibility via featureCode.
 * Icons: Heroicons outline (24x24, single path).
 */

export type SidebarOwnerItem = {
  href: string;
  label: string;
  icon: string;
  featureCode?: string;
  children?: { href: string; label: string }[];
};

/** Heroicons outline paths (consistent 24x24) */
const ICONS = {
  dashboard: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
  pos: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4",
  sales: "M13 7h8m0 0v8m0-8l-8 8-4-4-6 6",
  purchase: "M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z",
  inventory: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4",
  customers: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z",
  dealers: "M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4",
  suppliers: "M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z",
  reports: "M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  staff: "M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z",
  settings: "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z",
  accessories: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4",
  usedPhones: "M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z",
  repairs: "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z",
  warranty: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z",
  ai: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z",
  marketing: "M12 8v13m0-13V6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2m-4 0h-2a2 2 0 00-2 2v2a2 2 0 002 2h2m0 0v13m-4 0h4",
  accounting: "M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z",
  backup: "M3 15a4 4 0 004 4h9a5 5 0 10-.2-9.99 5.002 5.002 0 10-9.78 2.096A4.501 4.501 0 003 15z",
  clipboard: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4",
  tag: "M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a2 2 0 012-2z",
  charity: "M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z",
} as const;

/**
 * Full shop-owner sidebar: all existing modules, grouped logically.
 * Order: Dashboard → Sales & POS → Inventory & Products → Used Phones & Dealers →
 * Accessories → Repairs → Warranty → Marketing (Lucky Draw) → Accounting & Charity →
 * Reports → Advanced Inventory → Staff → AI → Backup & Settings.
 */
export const SIDEBAR_OWNER_ITEMS: SidebarOwnerItem[] = [
  // ─── Home & Sales ─────────────────────────────────────────────────────────
  { href: "/dashboard", label: "Dashboard", icon: ICONS.dashboard },
  { href: "/pos", label: "POS", icon: ICONS.pos, featureCode: "POS" },
  {
    href: "/sales",
    label: "Sales",
    icon: ICONS.sales,
    featureCode: "POS",
    children: [
      { href: "/sales", label: "List" },
      { href: "/sales/new", label: "New Sale" },
      { href: "/sales/returns", label: "Returns" },
      { href: "/sales/pos", label: "POS" },
      { href: "/sales/dealer-bulk", label: "Dealer Bulk Sale" },
      { href: "/sales/reports", label: "Sales Reports" },
    ],
  },
  { href: "/quick-sale", label: "Quick Sale", icon: ICONS.sales, featureCode: "POS" },
  { href: "/purchase", label: "Purchase", icon: ICONS.purchase },

  // ─── Inventory & Products ───────────────────────────────────────────────────
  {
    href: "/inventory",
    label: "Inventory",
    icon: ICONS.inventory,
    children: [
      { href: "/inventory", label: "Stock" },
      { href: "/inventory/stock-transfer", label: "Stock Transfer" },
      { href: "/inventory/accessories", label: "Accessory Stock" },
      { href: "/inventory/audit", label: "Audit" },
    ],
  },
  { href: "/products", label: "Products", icon: ICONS.inventory },
  { href: "/brands", label: "Brands", icon: ICONS.tag },
  { href: "/categories", label: "Categories", icon: ICONS.tag },
  { href: "/sale-price-check", label: "Sale Price Check", icon: ICONS.sales },
  { href: "/exchange-stock", label: "Exchange Stock", icon: ICONS.inventory },

  // ─── Customers & Suppliers ──────────────────────────────────────────────────
  { href: "/customers", label: "Customers", icon: ICONS.customers },
  { href: "/suppliers", label: "Suppliers", icon: ICONS.suppliers },

  // ─── Used Phones & Dealers ──────────────────────────────────────────────────
  {
    href: "/used-phones",
    label: "Used Phones",
    icon: ICONS.usedPhones,
    featureCode: "USED_MOBILES",
    children: [
      { href: "/used-phones", label: "List" },
      { href: "/used-phones/intake", label: "Intake" },
      { href: "/used-phones/blacklist", label: "Blacklisted IMEIs" },
      { href: "/used-phones/imei-history", label: "IMEI History" },
    ],
  },
  {
    href: "/dealers",
    label: "Dealers",
    icon: ICONS.dealers,
    featureCode: "USED_MOBILES",
    children: [
      { href: "/dealers", label: "List" },
      { href: "/dealers/new", label: "New Dealer" },
      { href: "/dealer-payments", label: "Record Payment" },
      { href: "/dealer-returns", label: "Dealer Returns" },
    ],
  },

  // ─── Accessories ──────────────────────────────────────────────────────────
  {
    href: "/accessories",
    label: "Accessories",
    icon: ICONS.accessories,
    children: [
      { href: "/accessories", label: "List" },
      { href: "/accessories/new", label: "Add Accessory" },
    ],
  },

  // ─── Repairs & Warranty ────────────────────────────────────────────────────
  {
    href: "/repairs",
    label: "Repairs",
    icon: ICONS.repairs,
    children: [
      { href: "/repairs", label: "List" },
      { href: "/repairs/new", label: "New Repair" },
    ],
  },
  {
    href: "/warranty",
    label: "Warranty",
    icon: ICONS.warranty,
    children: [
      { href: "/warranty", label: "Overview" },
      { href: "/warranty/check", label: "Warranty Check" },
      { href: "/warranty/claims", label: "Warranty Claims" },
    ],
  },

  // ─── Marketing (Lucky Draw) ─────────────────────────────────────────────────
  {
    href: "/marketing",
    label: "Marketing",
    icon: ICONS.marketing,
    featureCode: "LUCKY_DRAW",
    children: [
      { href: "/marketing", label: "Overview" },
      { href: "/marketing/lucky-draw", label: "Lucky Draw Campaigns" },
      { href: "/marketing/lucky-draw/create", label: "Create Campaign" },
      { href: "/marketing/lucky-draw/tokens", label: "Token Pool" },
      { href: "/marketing/lucky-draw/prizes", label: "Prizes" },
      { href: "/marketing/lucky-draw/draw", label: "Draw Event" },
      { href: "/marketing/lucky-draw/winners", label: "Winners" },
      { href: "/marketing/lucky-draw/analytics", label: "Analytics" },
      { href: "/marketing/lucky-draw/live", label: "Live" },
      { href: "/marketing/lucky-draw/verify", label: "Verify" },
    ],
  },

  // ─── Accounting & Charity / Zakat ──────────────────────────────────────────
  {
    href: "/accounts",
    label: "Accounting",
    icon: ICONS.accounting,
    children: [
      { href: "/accounts", label: "Accounts" },
      { href: "/accounts/chart", label: "Chart of Accounts" },
      { href: "/journal/new", label: "New Journal Entry" },
      { href: "/ledger-entry", label: "Ledger Entry" },
      { href: "/ledger-view", label: "Ledger View" },
    ],
  },
  { href: "/accounting/charity", label: "Charity / Sadaqah", icon: ICONS.charity },

  // ─── Reports ──────────────────────────────────────────────────────────────
  {
    href: "/reports",
    label: "Reports",
    icon: ICONS.reports,
    featureCode: "ADVANCED_REPORTS",
    children: [
      { href: "/reports", label: "Overview" },
      { href: "/reports/sales", label: "Daily Sales" },
      { href: "/reports/profit", label: "Profit" },
      { href: "/reports/stock-value", label: "Stock Value" },
      { href: "/reports/dead-stock", label: "Dead Stock" },
      { href: "/reports/stock-summary", label: "Stock Summary" },
      { href: "/reports/customer-due", label: "Customer Due" },
      { href: "/reports/supplier-due", label: "Supplier Due" },
      { href: "/reports/receivable-aging", label: "Receivable Aging" },
      { href: "/reports/daily-closing", label: "Daily Closing" },
      { href: "/reports/warranty", label: "Warranty" },
      { href: "/reports/accessories", label: "Accessories" },
      { href: "/reports/audit", label: "Audit" },
      { href: "/reports/dealers", label: "Dealers" },
      { href: "/reports/dealer-sales", label: "Dealer Sales" },
      { href: "/reports/dealer-outstanding", label: "Dealer Outstanding" },
      { href: "/reports/used-phone-profit", label: "Used Phone Profit" },
      { href: "/reports/imei-profit", label: "IMEI Profit" },
      { href: "/reports/top-profit-models", label: "Top Profit Models" },
      { href: "/reports/trial-balance", label: "Trial Balance" },
      { href: "/reports/profit-loss", label: "Profit & Loss" },
      { href: "/reports/balance-sheet", label: "Balance Sheet" },
      { href: "/reports/cash-flow", label: "Cash Flow" },
      { href: "/reports/zakat", label: "Zakat" },
      { href: "/reports/charity", label: "Charity" },
      { href: "/reports/ai-daily", label: "AI Daily" },
    ],
  },

  // ─── Advanced Inventory ────────────────────────────────────────────────────
  {
    href: "/inventory-control",
    label: "Inventory Control",
    icon: ICONS.clipboard,
    children: [
      { href: "/inventory-control", label: "Dashboard" },
      { href: "/inventory-control/audit", label: "Quick Audit" },
      { href: "/inventory-control/print-new-stock", label: "Print New Stock" },
      { href: "/inventory-control/print-used-stock", label: "Print Used Stock" },
    ],
  },
  {
    href: "/stock-audit",
    label: "Stock Audit",
    icon: ICONS.clipboard,
    children: [
      { href: "/stock-audit", label: "Tasks" },
      { href: "/stock-audit/dashboard", label: "Audit Dashboard" },
    ],
  },

  // ─── Staff ──────────────────────────────────────────────────────────────────
  {
    href: "/staff",
    label: "Staff",
    icon: ICONS.staff,
    featureCode: "STAFF_MANAGEMENT",
    children: [
      { href: "/staff", label: "List" },
      { href: "/staff/new", label: "Add Staff" },
      { href: "/staff/permissions", label: "Permissions" },
      { href: "/staff/attendance", label: "Attendance" },
      { href: "/staff/activity", label: "Activity Log" },
      { href: "/staff/tasks", label: "Tasks" },
      { href: "/staff/performance", label: "Performance" },
      { href: "/staff/leaderboard", label: "Leaderboard" },
      { href: "/staff/monthly-report", label: "Monthly Report" },
      { href: "/staff/monitoring", label: "AI Monitoring" },
      { href: "/dashboard/staff/activity", label: "Activity History" },
      { href: "/dashboard/staff/attendance", label: "Attendance History" },
      { href: "/dashboard/staff/commission", label: "Commission" },
    ],
  },

  // ─── AI Intelligence ───────────────────────────────────────────────────────
  { href: "/ai/dashboard", label: "AI Intelligence", icon: ICONS.ai },

  // ─── Backup & Settings ──────────────────────────────────────────────────────
  {
    href: "/settings",
    label: "Settings",
    icon: ICONS.settings,
    children: [
      { href: "/settings", label: "General" },
      { href: "/settings/backup", label: "Backup & Restore" },
    ],
  },
];

/** Flat list of all routes in the sidebar (for diagnostics and tests) */
export function getAllSidebarRoutes(): { href: string; label: string; parent?: string }[] {
  const out: { href: string; label: string; parent?: string }[] = [];
  for (const item of SIDEBAR_OWNER_ITEMS) {
    out.push({ href: item.href, label: item.label, parent: undefined });
    for (const c of item.children ?? []) {
      out.push({ href: c.href, label: c.label, parent: item.label });
    }
  }
  return out;
}

/** Diagnostic: list of restored modules (grouped by section) for sidebar restoration report */
export const SIDEBAR_RESTORED_DIAGNOSTIC: { section: string; featureCode?: string; routes: { href: string; label: string }[] }[] = [
  { section: "Dashboard", routes: [{ href: "/dashboard", label: "Dashboard" }] },
  { section: "POS & Sales", featureCode: "POS", routes: [{ href: "/pos", label: "POS" }, { href: "/sales", label: "Sales" }, { href: "/quick-sale", label: "Quick Sale" }, { href: "/purchase", label: "Purchase" }] },
  { section: "Inventory & Products", routes: [{ href: "/inventory", label: "Inventory" }, { href: "/products", label: "Products" }, { href: "/brands", label: "Brands" }, { href: "/categories", label: "Categories" }, { href: "/sale-price-check", label: "Sale Price Check" }, { href: "/exchange-stock", label: "Exchange Stock" }] },
  { section: "Customers & Suppliers", routes: [{ href: "/customers", label: "Customers" }, { href: "/suppliers", label: "Suppliers" }] },
  { section: "Used Phones", featureCode: "USED_MOBILES", routes: [{ href: "/used-phones", label: "Used Phones" }, { href: "/dealers", label: "Dealers" }] },
  { section: "Accessories", routes: [{ href: "/accessories", label: "Accessories" }] },
  { section: "Repairs", routes: [{ href: "/repairs", label: "Repairs" }] },
  { section: "Warranty", routes: [{ href: "/warranty", label: "Warranty" }] },
  { section: "Marketing (Lucky Draw)", featureCode: "LUCKY_DRAW", routes: [{ href: "/marketing", label: "Marketing" }] },
  { section: "Accounting", routes: [{ href: "/accounts", label: "Accounting" }, { href: "/accounting/charity", label: "Charity / Sadaqah" }] },
  { section: "Reports", featureCode: "ADVANCED_REPORTS", routes: [{ href: "/reports", label: "Reports" }] },
  { section: "Advanced Inventory", routes: [{ href: "/inventory-control", label: "Inventory Control" }, { href: "/stock-audit", label: "Stock Audit" }] },
  { section: "Staff", featureCode: "STAFF_MANAGEMENT", routes: [{ href: "/staff", label: "Staff" }] },
  { section: "AI Intelligence", routes: [{ href: "/ai/dashboard", label: "AI Intelligence" }] },
  { section: "Backup & Settings", routes: [{ href: "/settings", label: "Settings" }, { href: "/settings/backup", label: "Backup & Restore" }] },
];
