# Sidebar restoration diagnostic – Shop owner interface

All existing app routes have been reconnected to the shop-owner sidebar. No pages were deleted.

## Restored modules (by section)

| Section | Feature code | Routes restored |
|--------|--------------|-----------------|
| **Dashboard** | — | `/dashboard` |
| **POS & Sales** | POS | `/pos`, `/sales` (List, New Sale, Returns, POS, Dealer Bulk Sale, Sales Reports), `/quick-sale`, `/purchase` |
| **Inventory & Products** | — | `/inventory` (Stock, Stock Transfer, Accessory Stock, Audit), `/products`, `/brands`, `/categories`, `/sale-price-check`, `/exchange-stock` |
| **Customers & Suppliers** | — | `/customers`, `/suppliers` |
| **Used Phones** | USED_MOBILES | `/used-phones` (List, Intake, Blacklisted IMEIs, IMEI History), `/dealers` (List, New Dealer, Record Payment, Dealer Returns) |
| **Accessories** | — | `/accessories` (List, Add Accessory) |
| **Repairs** | — | `/repairs` (List, New Repair) |
| **Warranty** | — | `/warranty` (Overview, Warranty Check, Warranty Claims) |
| **Marketing (Lucky Draw)** | LUCKY_DRAW | `/marketing`, `/marketing/lucky-draw` (Campaigns, Create, Token Pool, Prizes, Draw, Winners, Analytics, Live, Verify) |
| **Accounting** | — | `/accounts`, `/accounts/chart`, `/journal/new`, `/ledger-entry`, `/ledger-view`, `/accounting/charity` |
| **Charity / Zakat** | — | `/accounting/charity`, reports: `/reports/zakat`, `/reports/charity` |
| **Reports** | ADVANCED_REPORTS | `/reports` + all report sub-routes (Daily Sales, Profit, Stock Value, Dead Stock, Customer/Supplier Due, Receivable Aging, Daily Closing, Warranty, Accessories, Audit, Dealers, Dealer Sales/Outstanding, Used Phone Profit, IMEI Profit, Top Profit Models, Trial Balance, P&L, Balance Sheet, Cash Flow, Zakat, Charity, AI Daily) |
| **Advanced Inventory** | — | `/inventory-control` (Dashboard, Quick Audit, Print New/Used Stock), `/stock-audit` (Tasks, Audit Dashboard) |
| **Staff** | STAFF_MANAGEMENT | `/staff` (List, Add Staff, Permissions, Attendance, Activity, Tasks, Performance, Leaderboard, Monthly Report, AI Monitoring), `/dashboard/staff/activity`, `/dashboard/staff/attendance`, `/dashboard/staff/commission` |
| **AI Intelligence** | — | `/ai/dashboard` |
| **Backup & Settings** | — | `/settings`, `/settings/backup` |

## Configuration file

- **`config/sidebar-owner.ts`** – Single source of truth for the shop-owner sidebar. Exports:
  - `SIDEBAR_OWNER_ITEMS` – Full menu tree (used by `SHOP_MENU_ITEMS` in `menu-constants.ts`).
  - `getAllSidebarRoutes()` – Flat list of all routes.
  - `SIDEBAR_RESTORED_DIAGNOSTIC` – Section list for this diagnostic.

## Role-based visibility

- **POS**: POS, Sales, Quick Sale (when plan has POS).
- **USED_MOBILES**: Used Phones, Dealers (when plan has used mobiles).
- **ADVANCED_REPORTS**: Reports section (when plan has advanced reports).
- **STAFF_MANAGEMENT**: Staff section (when plan has staff management).
- **LUCKY_DRAW**: Marketing / Lucky Draw (when plan has lucky draw).

Items without `featureCode` are visible to all shop owners.

## Files changed

- `config/sidebar-owner.ts` – New sidebar config.
- `components/sidebars/menu-constants.ts` – `SHOP_MENU_ITEMS` now imports from `config/sidebar-owner.ts`.
- `components/sidebars/SidebarNav.tsx` – Active state extended for all restored path prefixes (accessories, used-phones, repairs, warranty, accounts, journal, ledger, inventory-control, stock-audit, ai, settings).
