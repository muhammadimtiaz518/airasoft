#!/usr/bin/env node
/**
 * Generates Sidebar Module Report: total modules, routes connected, missing pages.
 * Run: node scripts/sidebar-module-report.mjs
 * Uses config/modules.ts (via dynamic import of the built config or by reading routes from a JSON export).
 * This script uses fs to discover app routes and does not require importing TypeScript.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const appDir = path.join(root, "app");

/** Recursively find all page.tsx files under dir, return routes (e.g. /dashboard, /sales/returns) */
function discoverAppRoutes(dir, prefix = "") {
  const routes = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.isDirectory()) {
      if (e.name.startsWith("[")) continue; // skip dynamic segments for "exact" match
      routes.push(...discoverAppRoutes(path.join(dir, e.name), rel));
    } else if (e.name === "page.tsx" || e.name === "page.js") {
      const route = prefix ? `/${prefix}` : "/";
      routes.push(route === "" ? "/" : route);
    }
  }
  return routes;
}

/** All routes defined in config/modules.ts - keep in sync with MODULES */
const MODULE_ROUTES = [
  "/dashboard",
  "/pos",
  "/quick-sale",
  "/sales",
  "/sales/returns",
  "/sales/new",
  "/sales/dealer-bulk",
  "/sales/reports",
  "/purchase",
  "/inventory",
  "/products",
  "/categories",
  "/brands",
  "/inventory/stock-transfer",
  "/stock-audit",
  "/inventory/audit",
  "/sale-price-check",
  "/exchange-stock",
  "/accessories",
  "/accessories/new",
  "/inventory/accessories",
  "/used-phones",
  "/used-phones/intake",
  "/used-phones/blacklist",
  "/used-phones/imei-history",
  "/repairs",
  "/repairs/new",
  "/warranty",
  "/warranty/check",
  "/warranty/claims",
  "/customers",
  "/dealers",
  "/dealers/new",
  "/dealer-payments",
  "/dealer-returns",
  "/suppliers",
  "/accounts",
  "/accounts/chart",
  "/journal/new",
  "/ledger-entry",
  "/ledger-view",
  "/accounting/charity",
  "/reports",
  "/reports/sales",
  "/reports/profit",
  "/reports/stock-value",
  "/reports/dead-stock",
  "/reports/stock-summary",
  "/reports/customer-due",
  "/reports/supplier-due",
  "/reports/receivable-aging",
  "/reports/daily-closing",
  "/reports/warranty",
  "/reports/accessories",
  "/reports/dealers",
  "/reports/dealer-sales",
  "/reports/dealer-outstanding",
  "/reports/used-phone-profit",
  "/reports/imei-profit",
  "/reports/top-profit-models",
  "/reports/trial-balance",
  "/reports/profit-loss",
  "/reports/balance-sheet",
  "/reports/cash-flow",
  "/reports/audit",
  "/reports/ai-daily",
  "/reports/zakat",
  "/reports/charity",
  "/marketing/lucky-draw",
  "/marketing/lucky-draw/create",
  "/marketing/lucky-draw/tokens",
  "/marketing/lucky-draw/prizes",
  "/marketing/lucky-draw/draw",
  "/marketing/lucky-draw/winners",
  "/marketing/lucky-draw/analytics",
  "/marketing/lucky-draw/live",
  "/marketing/lucky-draw/verify",
  "/ai/dashboard",
  "/staff",
  "/staff/new",
  "/staff/permissions",
  "/staff/attendance",
  "/staff/activity",
  "/staff/tasks",
  "/staff/performance",
  "/staff/leaderboard",
  "/staff/monthly-report",
  "/staff/monitoring",
  "/dashboard/staff/activity",
  "/dashboard/staff/attendance",
  "/dashboard/staff/commission",
  "/inventory-control",
  "/inventory-control/audit",
  "/inventory-control/print-new-stock",
  "/inventory-control/print-used-stock",
  "/settings",
  "/settings/backup",
];

const TOTAL_MODULES = 20;

function main() {
  const appRoutes = discoverAppRoutes(appDir);
  const appSet = new Set(appRoutes);
  const moduleSet = new Set(MODULE_ROUTES);
  const connected = MODULE_ROUTES.filter((r) => appSet.has(r));
  const missing = MODULE_ROUTES.filter((r) => !appSet.has(r));

  const report = [
    "# Sidebar Module System Report",
    "",
    "## Summary",
    "",
    "| Metric | Count |",
    "|--------|-------|",
    `| Total modules | ${TOTAL_MODULES} |`,
    `| Routes in config | ${MODULE_ROUTES.length} |`,
    `| Routes connected (page exists) | ${connected.length} |`,
    `| Missing pages (link exists, no page) | ${missing.length} |`,
    "",
    "## Modules",
    "",
    "1. Dashboard",
    "2. POS",
    "3. Sales",
    "4. Purchase",
    "5. Inventory",
    "6. Accessories",
    "7. Used Phones",
    "8. Repairs",
    "9. Warranty",
    "10. Customers",
    "11. Dealers",
    "12. Suppliers",
    "13. Accounts",
    "14. Reports",
    "15. Islamic Finance",
    "16. Lucky Draw",
    "17. AI Intelligence",
    "18. Staff",
    "19. Inventory Control",
    "20. System",
    "",
    "## Missing Pages (warnings only; UI does not break)",
    "",
    ...(missing.length ? missing.map((r) => `- \`${r}\``) : ["- None"]),
    "",
    "---",
    `Generated at ${new Date().toISOString()}`,
  ].join("\n");

  const outPath = path.join(root, "config", "SIDEBAR_MODULE_REPORT.md");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, report, "utf8");
  console.log(report);
  console.log("\nReport written to", outPath);
}

main();
