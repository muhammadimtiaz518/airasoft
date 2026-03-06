"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import GlobalSearch from "./GlobalSearch";
import CloudSyncStatus from "./CloudSyncStatus";
import { ShopSwitcher } from "./ShopSwitcher";
import ZakatReminder from "./ZakatReminder";
import { ROLES } from "@/lib/admin-context";
import { AdminSidebar } from "./sidebars/AdminSidebar";
import { ShopSidebar } from "./sidebars/ShopSidebar";
import { ModuleSidebar } from "./sidebars/ModuleSidebar";
import { StaffSidebar } from "./sidebars/StaffSidebar";


function getPageTitle(pathname: string): string {
  if (pathname === "/" || pathname === "/dashboard") return "AI Profit Dashboard";
  if (pathname === "/quick-sale") return "Quick Sale";
  if (pathname === "/purchase") return "Purchase";
  if (pathname === "/sales") return "Sales";
  if (pathname === "/sales/new") return "New Sale";
  if (pathname === "/sales/dealer-bulk") return "Dealer Bulk Sale";
  if (pathname === "/sales/returns") return "Returns & Exchanges";
  if (pathname === "/pos" || pathname === "/sales/pos") return "POS";
  if (pathname === "/exchange-stock") return "Exchange Stock";
  if (pathname === "/sales/reports") return "Sales Reports";
  if (pathname.startsWith("/sales/") && !pathname.match(/\/sales\/(new|returns|pos|reports)$/)) return "Sale Invoice";
  if (pathname === "/customers") return "Customers";
  if (pathname === "/dealers") return "Dealers";
  if (pathname === "/dealer-payments") return "Dealer Payment";
  if (pathname === "/dealers/new") return "New Dealer";
  if (pathname === "/dealer-returns") return "Dealer Returns";
  if (pathname.startsWith("/dealers/") && !pathname.endsWith("/ledger")) return "Dealer Profile";
  if (pathname.includes("/dealers/") && pathname.endsWith("/ledger")) return "Dealer Ledger";
  if (pathname.includes("/imei-history")) return "IMEI History";
  if (pathname === "/reports/sales") return "Daily Sales Report";
  if (pathname === "/reports/profit") return "Profit Report";
  if (pathname === "/reports/stock-value") return "Stock Value Report";
  if (pathname === "/reports/dead-stock") return "Dead Stock Report";
  if (pathname === "/reports/customer-due") return "Customer Due Report";
  if (pathname === "/reports/supplier-due") return "Supplier Due Report";
  if (pathname === "/reports/warranty") return "Warranty Report";
  if (pathname === "/reports/receivable-aging") return "Receivable Aging";
  if (pathname === "/reports/dealer-sales") return "Dealer Sales";
  if (pathname === "/reports/dealers") return "Dealer Reports";
  if (pathname === "/reports/imei-profit") return "IMEI Profit Report";
  if (pathname === "/reports/top-profit-models") return "Top Profit Models";
  if (pathname === "/reports/daily-closing") return "Daily Closing";
  if (pathname === "/inventory" || pathname === "/inventory/stock-transfer") return "Inventory";
  if (pathname === "/sale-price-check") return "Sale Price Check";
  if (pathname === "/stock-audit") return "Stock Audit";
  if (pathname === "/inventory-control") return "Inventory Control";
  if (pathname === "/inventory-control/audit") return "Admin Quick Audit";
  if (pathname === "/inventory-control/print-new-stock") return "Print New Stock";
  if (pathname === "/inventory-control/print-used-stock") return "Print Used Stock";
  if (pathname === "/stock-audit/dashboard") return "Audit Dashboard";
  if (pathname.startsWith("/stock-audit/")) return "Stock Audit";
  if (pathname === "/used-phones") return "Used Phones";
  if (pathname === "/used-phones/intake") return "Used Phone Intake";
  if (pathname === "/used-phones/blacklist") return "Blacklisted IMEIs";
  if (pathname === "/used-phones/imei-history") return "IMEI History";
  if (pathname === "/reports/used-phone-profit") return "Used Phone Profit Report";
  if (pathname === "/repairs") return "Repairs";
  if (pathname === "/repairs/new") return "New Repair";
  if (pathname.startsWith("/repairs/")) return "Repair Job";
  if (pathname === "/warranty") return "Warranty";
  if (pathname === "/warranty/check") return "Warranty Check";
  if (pathname === "/warranty/claims") return "Warranty Claims";
  if (pathname === "/accessories") return "Accessories";
  if (pathname === "/accessories/new") return "Add Accessory";
  if (pathname === "/brands") return "Brands";
  if (pathname === "/categories") return "Categories";
  if (pathname === "/products") return "Products";
  if (pathname.startsWith("/products/") && pathname.endsWith("/variants")) return "Product Variants";
  if (pathname === "/accounts") return "Accounts";
  if (pathname === "/accounts/chart") return "Chart of Accounts";
  if (pathname === "/journal/new") return "New Journal Entry";
  if (pathname === "/ledger-entry") return "Ledger Entry";
  if (pathname === "/ledger-view") return "Ledger View";
  if (pathname.match(/^\/suppliers\/[^/]+$/) && !pathname.endsWith("/ledger")) return "Supplier Ledger";
  if (pathname.startsWith("/suppliers/")) return "Supplier";
  if (pathname === "/suppliers") return "Suppliers";
  if (pathname === "/staff") return "Staff";
  if (pathname === "/staff/performance") return "Staff Performance";
  if (pathname === "/staff/activity") return "Activity Log";
  if (pathname === "/staff/attendance") return "Attendance";
  if (pathname === "/dashboard/staff/activity") return "Staff Activity Log";
  if (pathname === "/dashboard/staff/attendance") return "Staff Attendance History";
  if (pathname === "/dashboard/staff/commission") return "Staff Commission";
  if (pathname === "/staff/tasks") return "Staff Tasks";
  if (pathname === "/staff/monitoring") return "AI Staff Monitoring";
  if (pathname === "/staff/leaderboard") return "Staff Leaderboard";
  if (pathname === "/staff/monthly-report") return "Monthly Performance Report";
  if (pathname === "/reports") return "Reports";
  if (pathname === "/ai/dashboard") return "AI Business Intelligence";
  if (pathname === "/reports/trial-balance") return "Trial Balance";
  if (pathname === "/reports/profit-loss") return "Profit & Loss";
  if (pathname === "/reports/balance-sheet") return "Balance Sheet";
  if (pathname === "/reports/cash-flow") return "Cash Flow";
  if (pathname === "/reports/stock-summary") return "Stock Summary";
  if (pathname === "/settings/backup") return "Backup & Restore";
  if (pathname === "/settings") return "Settings";
  if (pathname === "/admin/dashboard") return "Admin Dashboard";
  if (pathname === "/admin/shops") return "Shop Management";
  if (pathname === "/admin/plans") return "Plans";
  if (pathname === "/admin/subscriptions") return "Subscriptions";
  if (pathname === "/admin/features") return "Feature Control";
  if (pathname === "/admin/ai-dev") return "AI Dev Mode";
  if (pathname === "/admin/ai-doctor") return "AI System Doctor";
  if (pathname === "/admin/users") return "Users";
  if (pathname === "/admin/settings") return "System Settings";
  if (pathname === "/admin/period") return "Accounting Periods";
  if (pathname === "/accounting/charity") return "Charity / Sadaqah";
  if (pathname === "/reports/zakat") return "Zakat Report";
  if (pathname === "/reports/charity") return "Charity Report";
  if (pathname === "/reports/accessories") return "Accessory Report";
  if (pathname === "/admin/audit") return "Audit Log";
  if (pathname.startsWith("/admin")) return "Admin";
  if (pathname === "/marketing") return "Marketing";
  if (pathname === "/marketing/lucky-draw") return "Lucky Draw Campaigns";
  if (pathname === "/marketing/lucky-draw/create") return "Create Campaign";
  if (pathname.includes("/lucky-draw/tokens")) return "Token Pool";
  if (pathname.includes("/lucky-draw/prizes")) return "Prizes";
  if (pathname.includes("/lucky-draw/draw")) return "Draw Event";
  if (pathname.includes("/lucky-draw/winners")) return "Winners";
  if (pathname.includes("/lucky-draw/analytics")) return "Lucky Draw Analytics";
  if (pathname.startsWith("/marketing")) return "Marketing";
  return "Dashboard";
}

function Icon({ path, className }: { path: string; className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d={path} />
    </svg>
  );
}

export default function AppShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const isLogin = pathname === "/login";
  const isPrintPage = pathname?.startsWith("/print/");
  const isLiveTV = pathname?.includes("/marketing/lucky-draw/live");
  const [searchOpen, setSearchOpen] = useState(false);
  const [openQuickAdd, setOpenQuickAdd] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);

  useEffect(() => {
    if (!pathname || isLogin || isPrintPage) return;
    fetch("/api/auth/me", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => data?.role != null && setUserRole(data.role))
      .catch(() => {});
  }, [pathname, isLogin, isPrintPage]);

  const isSuperAdmin = userRole === ROLES.SUPER_ADMIN;
  const isShopOwner = ["OWNER", "SHOP_ADMIN"].includes(userRole ?? "");
  const isStaffOrManager = ["MANAGER", "CASHIER", "TECHNICIAN", "SALES"].includes(userRole ?? "");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      const searchEl = document.querySelector("[data-global-search]");
      if (searchEl && !searchEl.contains(target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [searchOpen]);

  useEffect(() => {
    if (!openQuickAdd) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      const quickAddEl = document.querySelector("[data-quick-add]");
      if (quickAddEl && !quickAddEl.contains(target)) {
        setOpenQuickAdd(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [openQuickAdd]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    router.push("/login");
    router.refresh();
  };

  if (isLogin || isPrintPage || isLiveTV) {
    return <>{children}</>;
  }

  const pageTitle = getPageTitle(pathname);

  return (
    <div className="flex h-screen overflow-hidden bg-white">
      {/* Sidebar - fixed left. Shop: dynamic module sidebar (w-64); Admin/Staff: collapsed hover expand */}
      <aside
        className={`fixed left-0 top-0 z-40 h-screen flex flex-col border-r border-slate-200 overflow-hidden shrink-0 ${
          !isSuperAdmin && isShopOwner
            ? "w-64 bg-slate-50"
            : "group w-16 hover:w-60 bg-white transition-[width] duration-300 ease-in-out"
        }`}
      >
        {isSuperAdmin ? (
          <AdminSidebar />
        ) : isShopOwner ? (
          <ModuleSidebar />
        ) : (
          <StaffSidebar />
        )}
      </aside>

      {/* Main area - ml-16 or ml-64 for fixed sidebar */}
      <div
        className={`flex-1 flex flex-col min-w-0 min-h-0 ${!isSuperAdmin && isShopOwner ? "ml-64" : "ml-16"}`}
      >
        {/* Top command bar */}
        <header className="h-14 shrink-0 flex items-center justify-between gap-4 px-6 bg-white border-b border-slate-200">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-semibold text-slate-900">{pageTitle}</h1>
            {(pathname === "/" || pathname === "/dashboard") && isShopOwner && (
              <>
                <Link
                  href="/reports/top-profit-models"
                  className="px-3 py-1.5 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors"
                >
                  Model Monitor
                </Link>
                <Link
                  href="/staff/monitoring"
                  className="px-3 py-1.5 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors"
                >
                  Staff Monitor
                </Link>
              </>
            )}
          </div>
          <div className="flex items-center gap-3 flex-1 justify-end max-w-2xl">
            {!isSuperAdmin && <ShopSwitcher />}
            <CloudSyncStatus />
            {searchOpen ? (
              <div className="flex-1 min-w-0 max-w-xl flex items-center gap-2" data-global-search>
                <GlobalSearch
                  isOpen={searchOpen}
                  onClose={() => setSearchOpen(false)}
                  inputRef={searchInputRef}
                  pathname={pathname ?? ""}
                />
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  className="text-sm text-slate-500 hover:text-slate-700 shrink-0"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="flex-1 min-w-0 max-w-xs px-4 py-2 text-sm rounded-lg border border-slate-200 bg-slate-50 text-slate-500 placeholder-slate-400 hover:bg-slate-100 hover:border-slate-300 transition-all text-left flex items-center gap-2"
              >
                <span className="flex-1 truncate">Search or Scan IMEI, Model, Invoice...</span>
                <kbd className="hidden sm:inline-flex px-1.5 py-0.5 text-xs font-mono bg-slate-200 rounded">⌘K</kbd>
              </button>
            )}
            {!isSuperAdmin && (
              <div className="relative shrink-0" data-quick-add>
                <button
                  type="button"
                  onClick={() => setOpenQuickAdd(!openQuickAdd)}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors"
                >
                  + Quick Add
                </button>
                {openQuickAdd && (
                  <div className="absolute right-0 mt-2 w-56 bg-white shadow-lg rounded-lg border border-slate-200 z-50 py-1">
                    <Link
                      href="/pos"
                      onClick={() => setOpenQuickAdd(false)}
                      className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
                    >
                      POS Sale
                    </Link>
                    <Link
                      href="/used-phones/intake"
                      onClick={() => setOpenQuickAdd(false)}
                      className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
                    >
                      Used Phone Intake
                    </Link>
                    <Link
                      href="/customers"
                      onClick={() => setOpenQuickAdd(false)}
                      className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
                    >
                      Add Customer
                    </Link>
                    <Link
                      href="/dealers/new"
                      onClick={() => setOpenQuickAdd(false)}
                      className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
                    >
                      Add Dealer
                    </Link>
                    <Link
                      href="/purchase"
                      onClick={() => setOpenQuickAdd(false)}
                      className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
                    >
                      New Purchase
                    </Link>
                    <Link
                      href="/dealer-payments"
                      onClick={() => setOpenQuickAdd(false)}
                      className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
                    >
                      Dealer Payment
                    </Link>
                  </div>
                )}
              </div>
            )}
            <button
              onClick={handleLogout}
              className="px-3 py-2 text-sm font-medium rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0"
            >
              Logout
            </button>
            <Link
              href={isSuperAdmin ? "/admin/settings" : "/settings"}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors shrink-0"
              title="Settings"
              aria-label="Settings"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </Link>
            <div className="w-8 h-8 rounded-full bg-slate-300 flex items-center justify-center text-sm font-medium text-slate-600 shrink-0">
              A
            </div>
          </div>
        </header>

        {/* Content - scrolls independently */}
        <main className="flex-1 overflow-y-auto p-6 bg-white min-h-0">
          {children}
        </main>
      </div>
      <ZakatReminder />
    </div>
  );
}
