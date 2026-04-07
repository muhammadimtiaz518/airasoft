"use client";

/**
 * AIRASOFT DASHBOARD – FINAL VERSION
 * DO NOT MODIFY WITHOUT ADMIN PERMISSION
 *
 * Locked layout and widgets. No automatic layout changes or new widgets.
 * Fixed grid: Desktop 3 per row | Tablet 2 per row | Mobile 1 per row.
 * Production widgets only. Experimental features disabled.
 */

import React, { useState, useEffect, useCallback, useMemo, memo } from "react";
import Link from "next/link";
import {
  DollarSign,
  TrendingUp,
  Percent,
  BookOpen,
  Landmark,
  Wallet,
  AlertTriangle,
  Turtle,
  Flame,
  Trophy,
  User,
  BarChart3,
  Bell,
  ShieldCheck,
} from "lucide-react";
import { UpdateBanner } from "@/components/UpdateBanner";
import { VersionFooter } from "@/components/VersionFooter";
type Summary = {
  todaySales: number;
  todayProfit: number;
  grossMargin: number;
  stockValue: number;
  dealerOutstanding: number;
  cashInHand: number;
  last7DaysProfit?: number[];
  totalInvoicesToday?: number;
  pendingReceivables?: number;
  topSellingModel?: string;
  monthlySales?: number;
};

type CharitySummary = {
  totalZakatPaid: number;
  totalCharityGiven: number;
  charityThisMonth: number;
  charityThisYear: number;
};

type KhataSummary = { totalDue: number; activeCustomerCount: number };
type AmanatSummary = { totalAmount: number; recordCount: number };
type TopModel = { model: string; variantId: number; totalProfit: number; unitsSold?: number };
type TopStaff = { staffId: number; name: string; salesAmount: number; salesCount: number };
type DeadStockItem = {
  variantId: number;
  model: string;
  monthsSinceLastSale: number | null;
  daysInStock?: number;
  neverSold: boolean;
  stockQty: number;
};
type Alert = { id: string; type: string; title: string; message: string };
type AICard = {
  id: string;
  type: string;
  title: string;
  message: string;
  variantId?: number;
  model?: string;
};
type ActivityItem = { id: number | string; label: string; amount?: number; date: Date | string; party: string; status?: string };
type ActivityFeedItem = { type: string; message: string; date: string };

type ActivityData = {
  recentSales: ActivityItem[];
  recentPurchases: ActivityItem[];
  recentKhata: ActivityItem[];
  recentRepairs: ActivityItem[];
  feed?: ActivityFeedItem[];
};

type LowStockItem = { variantId: number; variantName: string; sku: string; stock: number; minThreshold: number };
type TopCustomer = { customerName: string; totalPurchase: number; invoiceCount: number };
type FinanceCard = {
  todaySales: number;
  shopExpenses: number;
  staffPayments: number;
  ownerWithdrawals: number;
  openingCash: number;
  remainingCash: number;
};

type LicenseInfo = {
  status: string | null;
  expiryDate: string | null;
  daysRemaining: number | null;
  renewedAt: string | null;
  isLifetime: boolean;
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

function formatDate(d: Date | string): string {
  try {
    const date = typeof d === "string" ? new Date(d) : d;
    return date.toLocaleDateString("en-PK", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  } catch {
    return String(d);
  }
}

/** Fixed responsive grid – do not change. Desktop 3 | Tablet 2 | Mobile 1 per row */
const GRID_3 = "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4";
/** Fixed 2-column row */
const GRID_2 = "grid grid-cols-1 lg:grid-cols-2 gap-4";

const DEFAULT_SUMMARY: Summary = {
  todaySales: 0,
  todayProfit: 0,
  grossMargin: 0,
  stockValue: 0,
  dealerOutstanding: 0,
  cashInHand: 0,
  last7DaysProfit: [],
  totalInvoicesToday: 0,
  pendingReceivables: 0,
  topSellingModel: "—",
  monthlySales: 0,
};

/** LOCKED widget list – do not add widgets without admin permission */
const DASHBOARD_LOCKED_WIDGETS = [
  "Today Profit", "Gross Margin", "Today Sales",
  "Active Khata", "Amanat-Dari", "Pending Payments",
  "Low Stock Alert", "Fast Moving Products", "Top Customer",
  "Top Models", "Top Staff", "Dead Stock",
  "Recent Activity", "AI Alerts",
  "Financial Summary", "Last 7 Days Profit Graph",
] as const;

const StatCard = memo(function StatCard({
  icon: Icon,
  title,
  value,
  subtitle,
  href,
  iconBg = "bg-slate-100",
  iconColor = "text-slate-700",
  valueLoading,
}: {
  icon: React.ElementType;
  title: string;
  value: string;
  subtitle?: string;
  href?: string;
  iconBg?: string;
  iconColor?: string;
  /** Skeleton for main value while dashboard data streams in */
  valueLoading?: boolean;
}) {
  const content = (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-md transition-all duration-200 hover:-translate-y-0.5">
      <div className="flex items-start justify-between gap-3">
        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${iconBg} ${iconColor}`}>
          <Icon className="h-6 w-6" strokeWidth={2} />
        </div>
      </div>
      <p className="mt-3 text-xs font-medium uppercase tracking-wide text-slate-500">{title}</p>
      {valueLoading ? (
        <div className="mt-1 h-9 w-36 max-w-[85%] rounded-md bg-slate-200 animate-pulse" aria-hidden />
      ) : (
        <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
      )}
      {subtitle && !valueLoading && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      {subtitle && valueLoading && <p className="mt-1 h-4 w-20 rounded bg-slate-100 animate-pulse" aria-hidden />}
    </div>
  );
  if (href) {
    return <Link href={href}>{content}</Link>;
  }
  return content;
});

const WidgetCard = memo(function WidgetCard({
  icon: Icon,
  title,
  children,
  iconBg = "bg-slate-100",
  iconColor = "text-slate-700",
  href,
}: {
  icon: React.ElementType;
  title: string;
  children: React.ReactNode;
  iconBg?: string;
  iconColor?: string;
  href?: string;
}) {
  const card = (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-md transition-all duration-200">
      <div className="flex items-center gap-3 mb-4">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${iconBg} ${iconColor}`}>
          <Icon className="h-5 w-5" strokeWidth={2} />
        </div>
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      </div>
      {children}
    </div>
  );
  if (href) return <Link href={href}>{card}</Link>;
  return card;
});

const ActivityFeed = memo(function ActivityFeed({ items, empty }: { items: ActivityFeedItem[]; empty: string }) {
  return (
    <ul className="space-y-2 max-h-64 overflow-y-auto">
      {items.length === 0 ? (
        <li className="text-sm text-slate-400">{empty}</li>
      ) : (
        items.map((item, i) => (
          <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
            <span className="shrink-0 text-slate-400">{formatDate(item.date)}</span>
            <span>{item.message}</span>
          </li>
        ))
      )}
    </ul>
  );
});

export default function Dashboard() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [topModels, setTopModels] = useState<TopModel[]>([]);
  const [topStaff, setTopStaff] = useState<TopStaff[]>([]);
  const [deadStock, setDeadStock] = useState<DeadStockItem[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [aiCards, setAICards] = useState<AICard[]>([]);
  const [charitySummary, setCharitySummary] = useState<CharitySummary | null>(null);
  const [khataSummary, setKhataSummary] = useState<KhataSummary | null>(null);
  const [amanatSummary, setAmanatSummary] = useState<AmanatSummary | null>(null);
  const [inventorySummary, setInventorySummary] = useState<{ lowStockCount: number } | null>(null);
  const [activity, setActivity] = useState<ActivityData | null>(null);
  const [lowStockItems, setLowStockItems] = useState<LowStockItem[]>([]);
  const [topCustomer, setTopCustomer] = useState<TopCustomer | null>(null);
  const [financeCard, setFinanceCard] = useState<FinanceCard | null>(null);
  const [licenseInfo, setLicenseInfo] = useState<LicenseInfo | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [
        summaryRes,
        modelsRes,
        staffRes,
        deadRes,
        alertsRes,
        financeRes,
        aiCardsRes,
        charityRes,
        khataRes,
        amanatRes,
        inventoryRes,
        activityRes,
        lowStockRes,
        topCustomerRes,
        financeCardRes,
        licenseRes,
      ] = await Promise.all([
        fetch("/api/dashboard/summary", { credentials: "include" }),
        fetch("/api/dashboard/top-models", { credentials: "include" }),
        fetch("/api/dashboard/top-staff", { credentials: "include" }),
        fetch("/api/dashboard/dead-stock", { credentials: "include" }),
        fetch("/api/dashboard/alerts", { credentials: "include" }),
        fetch("/api/dashboard/finance", { credentials: "include" }),
        fetch("/api/dashboard/ai-cards", { credentials: "include" }),
        fetch("/api/islamic-finance/charity/summary", { credentials: "include" }),
        fetch("/api/khata/summary", { credentials: "include" }),
        fetch("/api/amanat/summary", { credentials: "include" }),
        fetch("/api/inventory/summary", { credentials: "include" }),
        fetch("/api/dashboard/activity", { credentials: "include" }),
        fetch("/api/dashboard/low-stock", { credentials: "include" }),
        fetch("/api/dashboard/top-customer", { credentials: "include" }),
        fetch("/api/dashboard/finance-card", { credentials: "include" }),
        fetch("/api/dashboard/license", { credentials: "include" }),
      ]);

      const summaryData = summaryRes.ok ? await summaryRes.json() : {};
      const financeData = financeRes.ok ? await financeRes.json() : {};

      setSummary({
        todaySales: summaryData.todaySales ?? 0,
        todayProfit: summaryData.todayProfit ?? 0,
        grossMargin: summaryData.grossMargin ?? 0,
        stockValue: summaryData.stockValue ?? 0,
        dealerOutstanding: summaryData.dealerOutstanding ?? 0,
        cashInHand: financeData.cashDrawerBalance ?? 0,
        last7DaysProfit: Array.isArray(summaryData.last7DaysProfit) ? summaryData.last7DaysProfit : [],
        totalInvoicesToday: summaryData.totalInvoicesToday ?? 0,
        pendingReceivables: summaryData.pendingReceivables ?? 0,
        topSellingModel: summaryData.topSellingModel ?? "—",
        monthlySales: summaryData.monthlySales ?? 0,
      });

      setTopModels(modelsRes.ok ? await modelsRes.json() : []);
      setTopStaff(staffRes.ok ? await staffRes.json() : []);
      const deadData = deadRes.ok ? await deadRes.json() : {};
      setDeadStock(deadData.items ?? []);
      const alertsData = alertsRes.ok ? await alertsRes.json() : {};
      setAlerts(alertsData.alerts ?? []);
      const aiCardsData = aiCardsRes.ok ? await aiCardsRes.json() : {};
      setAICards(aiCardsData.cards ?? []);
      const charityData = charityRes.ok ? await charityRes.json() : {};
      setCharitySummary(charityData);
      const khataData = khataRes.ok ? await khataRes.json() : {};
      setKhataSummary({ totalDue: khataData.totalDue ?? 0, activeCustomerCount: khataData.activeCustomerCount ?? 0 });
      const amanatData = amanatRes.ok ? await amanatRes.json() : {};
      setAmanatSummary({ totalAmount: amanatData.totalAmount ?? 0, recordCount: amanatData.recordCount ?? 0 });
      const invData = inventoryRes.ok ? await inventoryRes.json() : {};
      setInventorySummary(invData.lowStockCount != null ? { lowStockCount: invData.lowStockCount } : null);
      const actData = activityRes.ok ? await activityRes.json() : {};
      setActivity(actData);
      const lowStockData = lowStockRes.ok ? await lowStockRes.json() : [];
      setLowStockItems(Array.isArray(lowStockData) ? lowStockData : []);
      const topCustData = topCustomerRes.ok ? await topCustomerRes.json() : null;
      setTopCustomer(topCustData);
      const fcData = financeCardRes.ok ? await financeCardRes.json() : null;
      setFinanceCard(fcData);
      const licenseData = licenseRes.ok ? await licenseRes.json() : null;
      setLicenseInfo(licenseData);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load dashboard");
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    const onAmanatUpdated = () => fetchAll();
    window.addEventListener("amanat-updated", onAmanatUpdated);
    return () => window.removeEventListener("amanat-updated", onAmanatUpdated);
  }, [fetchAll]);

  /** All hooks above – memoized values use safe optional chaining so they run unconditionally */
  const last7 = useMemo(() => summary?.last7DaysProfit ?? [], [summary?.last7DaysProfit]);
  const maxFinancial = useMemo(
    () =>
      Math.max(
        summary?.stockValue ?? 0,
        summary?.dealerOutstanding ?? 0,
        summary?.cashInHand ?? 0,
        1
      ),
    [summary?.stockValue, summary?.dealerOutstanding, summary?.cashInHand]
  );
  const lowStockSlice = useMemo(() => lowStockItems.slice(0, 8), [lowStockItems]);
  const topModelsSlice = useMemo(() => topModels.slice(0, 8), [topModels]);
  const topModelsRow4 = useMemo(() => topModels.slice(0, 5), [topModels]);
  const topStaffSlice = useMemo(() => topStaff.slice(0, 5), [topStaff]);
  const deadStockSlice = useMemo(() => deadStock.slice(0, 5), [deadStock]);
  const alertsSlice = useMemo(() => alerts.slice(0, 5), [alerts]);
  const aiCardsSlice = useMemo(() => aiCards.slice(0, 3), [aiCards]);
  const activityFeed = useMemo(() => activity?.feed ?? [], [activity?.feed]);

  const stillLoading = summary === null && error === null;
  const s = summary ?? DEFAULT_SUMMARY;

  const license = licenseInfo;
  const renewedRecently =
    license?.renewedAt &&
    (Date.now() - new Date(license.renewedAt).getTime() < 24 * 60 * 60 * 1000);
  const daysLeft = license?.daysRemaining ?? null;
  const showExpiryWarning =
    daysLeft != null && daysLeft <= 7 && daysLeft > 0 && !license?.isLifetime;

  return (
    <div className="space-y-6 pb-8">
      <UpdateBanner />

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span>Could not refresh all dashboard data: {error}</span>
          <button
            type="button"
            onClick={() => fetchAll()}
            className="shrink-0 rounded-lg bg-rose-900 px-3 py-2 text-xs font-medium text-white hover:bg-rose-800 min-h-[40px]"
          >
            Retry
          </button>
        </div>
      )}

      {stillLoading && (
        <p className="text-xs text-slate-500 flex items-center gap-2" aria-live="polite">
          <span className="inline-block h-3.5 w-3.5 rounded-full border-2 border-slate-300 border-t-slate-600 animate-spin" />
          Loading latest figures…
        </p>
      )}

      {renewedRecently && (
        <div className="rounded-lg px-4 py-3 bg-emerald-50 text-emerald-800 text-sm flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 shrink-0" />
          Your license has been extended by the administrator.
        </div>
      )}
      {showExpiryWarning && (
        <div className="rounded-lg px-4 py-3 bg-amber-50 text-amber-800 text-sm flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          Your license will expire in {daysLeft} day{daysLeft !== 1 ? "s" : ""}. Please contact administrator.
        </div>
      )}

      {license && license.status != null && (
        <section>
          <div className={GRID_3}>
            <StatCard
              icon={ShieldCheck}
              title="License Status"
              value={license.status}
              subtitle={
                license.isLifetime
                  ? "Lifetime"
                  : license.expiryDate
                    ? `Expires ${new Date(license.expiryDate).toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" })}${daysLeft != null ? ` · ${daysLeft} days left` : ""}`
                    : undefined
              }
              iconBg={
                license.status === "ACTIVE"
                  ? "bg-emerald-100"
                  : license.status === "EXPIRING"
                    ? "bg-amber-100"
                    : "bg-slate-100"
              }
              iconColor={
                license.status === "ACTIVE"
                  ? "text-emerald-700"
                  : license.status === "EXPIRING"
                    ? "text-amber-700"
                    : "text-slate-700"
              }
            />
          </div>
        </section>
      )}

      {/* LOCKED Row 1: Today Profit | Gross Margin | Today Sales */}
      <section>
        <div className={GRID_3}>
          <StatCard
            icon={TrendingUp}
            title="Today Profit"
            value={`PKR ${formatCurrency(s.todayProfit)}`}
            subtitle={s.todayProfit >= 0 ? "Profit" : "Loss"}
            iconBg={s.todayProfit >= 0 ? "bg-emerald-100" : "bg-rose-100"}
            iconColor={s.todayProfit >= 0 ? "text-emerald-700" : "text-rose-700"}
            valueLoading={stillLoading}
          />
          <StatCard
            icon={Percent}
            title="Gross Margin"
            value={`${s.grossMargin.toFixed(1)}%`}
            subtitle="Margin today"
            iconBg="bg-blue-100"
            iconColor="text-blue-700"
            valueLoading={stillLoading}
          />
          <StatCard
            icon={DollarSign}
            title="Today Sales"
            value={`PKR ${formatCurrency(s.todaySales)}`}
            subtitle="Today's revenue"
            iconBg="bg-slate-100"
            iconColor="text-slate-700"
            valueLoading={stillLoading}
          />
        </div>
      </section>

      {/* LOCKED Row 2: Active Khata | Amanat-Dari | Pending Payments */}
      <section>
        <div className={GRID_3}>
          <StatCard
            icon={BookOpen}
            title="Active Khata"
            value={`PKR ${formatCurrency(khataSummary?.totalDue ?? 0)}`}
            subtitle={`${khataSummary?.activeCustomerCount ?? 0} customers`}
            iconBg="bg-slate-100"
            iconColor="text-slate-700"
            valueLoading={stillLoading && khataSummary === null}
          />
          <StatCard
            icon={Landmark}
            title="Amanat-Dari"
            value={`PKR ${formatCurrency(amanatSummary?.totalAmount ?? 0)}`}
            subtitle={`${amanatSummary?.recordCount ?? 0} records`}
            iconBg="bg-violet-100"
            iconColor="text-violet-700"
            valueLoading={stillLoading && amanatSummary === null}
          />
          <StatCard
            icon={Wallet}
            title="Pending Payments"
            value={`PKR ${formatCurrency(khataSummary?.totalDue ?? 0)}`}
            subtitle={`${khataSummary?.activeCustomerCount ?? 0} customers with balance`}
            iconBg="bg-amber-100"
            iconColor="text-amber-700"
            valueLoading={stillLoading && khataSummary === null}
          />
        </div>
      </section>

      {/* LOCKED Row 3: Low Stock Alert | Fast Moving Products | Top Customer */}
      <section>
        <div className={GRID_3}>
          <WidgetCard icon={AlertTriangle} title="Low Stock Alert" iconBg="bg-amber-100" iconColor="text-amber-700" href="/inventory">
            <ul className="space-y-2 max-h-44 overflow-y-auto">
              {stillLoading ? (
                <>
                  <li className="h-4 rounded bg-slate-100 animate-pulse" />
                  <li className="h-4 w-[83%] rounded bg-slate-100 animate-pulse" />
                  <li className="h-4 w-[66%] rounded bg-slate-100 animate-pulse" />
                </>
              ) : lowStockSlice.length === 0 ? (
                <li className="text-sm text-slate-400">No low stock items</li>
              ) : (
                lowStockSlice.map((item) => (
                  <li key={item.variantId} className="text-sm text-slate-700">
                    {item.variantName} – Qty: {item.stock} (min: {item.minThreshold})
                  </li>
                ))
              )}
            </ul>
          </WidgetCard>
          <WidgetCard icon={Flame} title="Fast Moving Products" iconBg="bg-emerald-100" iconColor="text-emerald-700" href="/reports/top-profit-models">
            <ul className="space-y-2 max-h-44 overflow-y-auto">
              {stillLoading ? (
                <>
                  <li className="h-4 rounded bg-slate-100 animate-pulse" />
                  <li className="h-4 rounded bg-slate-100 animate-pulse w-[90%]" />
                  <li className="h-4 rounded bg-slate-100 animate-pulse w-[70%]" />
                </>
              ) : topModelsSlice.length === 0 ? (
                <li className="text-sm text-slate-400">No data</li>
              ) : (
                topModelsSlice.map((m) => (
                  <li key={m.variantId} className="text-sm text-slate-700">
                    {m.model} {m.unitsSold != null ? `(${m.unitsSold} sold)` : ""}
                  </li>
                ))
              )}
            </ul>
          </WidgetCard>
          <WidgetCard icon={User} title="Top Customer" iconBg="bg-blue-100" iconColor="text-blue-700">
            {stillLoading ? (
              <div className="space-y-2">
                <div className="h-5 w-40 rounded bg-slate-100 animate-pulse" />
                <div className="h-4 w-32 rounded bg-slate-100 animate-pulse" />
                <div className="h-4 w-24 rounded bg-slate-100 animate-pulse" />
              </div>
            ) : topCustomer ? (
              <div className="space-y-1">
                <p className="font-semibold text-slate-900">{topCustomer.customerName}</p>
                <p className="text-sm text-slate-600">Purchase: PKR {formatCurrency(topCustomer.totalPurchase)}</p>
                <p className="text-sm text-slate-600">Invoices: {topCustomer.invoiceCount}</p>
              </div>
            ) : (
              <p className="text-sm text-slate-400">No customer data</p>
            )}
          </WidgetCard>
        </div>
      </section>

      {/* LOCKED Row 4: Top Models | Top Staff | Dead Stock */}
      <section>
        <div className={GRID_3}>
          <WidgetCard icon={Trophy} title="Top Models" iconBg="bg-amber-100" iconColor="text-amber-700" href="/reports/top-profit-models">
            <ul className="space-y-2 max-h-44 overflow-y-auto">
              {stillLoading ? (
                <>
                  <li className="h-4 rounded bg-slate-100 animate-pulse" />
                  <li className="h-4 rounded bg-slate-100 animate-pulse w-[85%]" />
                  <li className="h-4 rounded bg-slate-100 animate-pulse w-[75%]" />
                </>
              ) : topModelsRow4.length === 0 ? (
                <li className="text-sm text-slate-400">No sales this month</li>
              ) : (
                topModelsRow4.map((m) => (
                  <li key={m.variantId} className="flex justify-between gap-2 text-sm text-slate-700">
                    <span className="truncate">{m.model}</span>
                    <span className="shrink-0 text-emerald-600">+{formatCurrency(m.totalProfit)}</span>
                  </li>
                ))
              )}
            </ul>
          </WidgetCard>
          <WidgetCard icon={User} title="Top Staff" iconBg="bg-blue-100" iconColor="text-blue-700" href="/staff/leaderboard">
            <ul className="space-y-2 max-h-44 overflow-y-auto">
              {stillLoading ? (
                <>
                  <li className="h-4 rounded bg-slate-100 animate-pulse" />
                  <li className="h-4 rounded bg-slate-100 animate-pulse w-[80%]" />
                  <li className="h-4 rounded bg-slate-100 animate-pulse w-[70%]" />
                </>
              ) : topStaffSlice.length === 0 ? (
                <li className="text-sm text-slate-400">No staff sales</li>
              ) : (
                topStaffSlice.map((st) => (
                  <li key={st.staffId} className="flex justify-between gap-2 text-sm text-slate-700">
                    <span className="truncate">{st.name}</span>
                    <span className="shrink-0">{formatCurrency(st.salesAmount)} PKR</span>
                  </li>
                ))
              )}
            </ul>
          </WidgetCard>
          <WidgetCard icon={Turtle} title="Dead Stock" iconBg="bg-orange-100" iconColor="text-orange-700" href="/reports/dead-stock">
            <ul className="space-y-2 max-h-44 overflow-y-auto">
              {stillLoading ? (
                <>
                  <li className="h-4 rounded bg-slate-100 animate-pulse" />
                  <li className="h-4 rounded bg-slate-100 animate-pulse w-[88%]" />
                  <li className="h-4 rounded bg-slate-100 animate-pulse w-[72%]" />
                </>
              ) : deadStockSlice.length === 0 ? (
                <li className="text-sm text-slate-400">No dead stock</li>
              ) : (
                deadStockSlice.map((d) => (
                  <li key={d.variantId} className="text-sm text-slate-700 truncate" title={d.model}>
                    {d.model} · {d.stockQty} in stock
                  </li>
                ))
              )}
            </ul>
          </WidgetCard>
        </div>
      </section>

      {/* LOCKED Row 5: Recent Activity | AI Alerts (production only – no experimental widgets) */}
      <section>
        <div className={GRID_2}>
          <WidgetCard icon={Bell} title="Recent Activity" iconBg="bg-slate-100" iconColor="text-slate-700">
            {stillLoading ? (
              <ul className="space-y-2 max-h-64 overflow-y-auto">
                <li className="h-4 rounded bg-slate-100 animate-pulse" />
                <li className="h-4 rounded bg-slate-100 animate-pulse w-[92%]" />
                <li className="h-4 rounded bg-slate-100 animate-pulse w-[80%]" />
              </ul>
            ) : (
              <ActivityFeed items={activityFeed} empty="No recent activity" />
            )}
          </WidgetCard>
          <WidgetCard icon={AlertTriangle} title="AI Alerts" iconBg="bg-rose-100" iconColor="text-rose-700">
            <ul className="space-y-2 max-h-64 overflow-y-auto">
              {stillLoading ? (
                <>
                  <li className="h-10 rounded-lg bg-slate-100 animate-pulse" />
                  <li className="h-10 rounded-lg bg-slate-100 animate-pulse" />
                </>
              ) : alertsSlice.length === 0 && aiCardsSlice.length === 0 ? (
                <li className="text-sm text-slate-400">No alerts</li>
              ) : (
                <>
                  {alertsSlice.map((a) => (
                    <li key={a.id} className={`text-sm p-2 rounded-lg ${a.type === "urgent" ? "bg-rose-50 text-rose-800" : "bg-amber-50 text-amber-800"}`}>
                      {a.title}: {a.message}
                    </li>
                  ))}
                  {aiCardsSlice.map((c) => (
                    <li key={c.id} className="text-sm p-2 rounded-lg bg-slate-50 text-slate-800">
                      {c.title} – {c.message}
                    </li>
                  ))}
                </>
              )}
            </ul>
          </WidgetCard>
        </div>
      </section>

      {/* LOCKED Row 6: Today's Cash / Financial Summary | Last 7 Days Profit Graph */}
      <section>
        <div className={GRID_2}>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">Today&apos;s Cash</h3>
            {stillLoading && !financeCard ? (
              <div className="space-y-3">
                <div className="h-4 w-full rounded bg-slate-100 animate-pulse" />
                <div className="h-4 w-full rounded bg-slate-100 animate-pulse" />
                <div className="h-4 w-[80%] rounded bg-slate-100 animate-pulse" />
              </div>
            ) : financeCard ? (
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Today&apos;s Sales</span>
                  <span className="font-medium text-slate-900">{formatCurrency(financeCard.todaySales)} PKR</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Shop Expenses</span>
                  <span className="font-medium text-slate-700">{formatCurrency(financeCard.shopExpenses)} PKR</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Staff Payments</span>
                  <span className="font-medium text-blue-700">{formatCurrency(financeCard.staffPayments)} PKR</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Owner Withdrawals</span>
                  <span className="font-medium text-violet-700">{formatCurrency(financeCard.ownerWithdrawals)} PKR</span>
                </div>
                <div className="flex justify-between text-sm font-semibold border-t border-slate-200 pt-3 mt-2">
                  <span className="text-slate-800">Remaining Cash</span>
                  <span className="text-emerald-700">{formatCurrency(financeCard.remainingCash)} PKR</span>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Dealer Balance</p>
                  <p className="text-xl font-bold text-amber-700 mt-1">{formatCurrency(s.dealerOutstanding)} PKR</p>
                  <div className="mt-2 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full bg-amber-500" style={{ width: `${Math.min(100, (s.dealerOutstanding / maxFinancial) * 100)}%` }} />
                  </div>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Cash in Hand</p>
                  <p className="text-xl font-bold text-emerald-700 mt-1">{formatCurrency(s.cashInHand)} PKR</p>
                  <div className="mt-2 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, (s.cashInHand / maxFinancial) * 100)}%` }} />
                  </div>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Stock Value</p>
                  <p className="text-xl font-bold text-slate-900 mt-1">{formatCurrency(s.stockValue)} PKR</p>
                  <div className="mt-2 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full bg-slate-600" style={{ width: `${Math.min(100, (s.stockValue / maxFinancial) * 100)}%` }} />
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">Last 7 Days Profit</h3>
            {stillLoading && last7.length === 0 ? (
              <div className="flex items-end gap-1.5 h-24">
                {[...Array(7)].map((_, i) => (
                  <div key={i} className="flex-1 min-w-0 flex flex-col items-center gap-1">
                    <div className="w-full rounded-t bg-slate-200 animate-pulse" style={{ height: `${12 + (i % 4) * 8}px` }} />
                    <span className="text-[10px] text-slate-400">{["6d", "5d", "4d", "3d", "2d", "1d", "T"][i]}</span>
                  </div>
                ))}
              </div>
            ) : last7.length > 0 ? (
              <div className="flex items-end gap-1.5 h-24">
                {last7.map((v, i) => {
                  const maxVal = Math.max(...last7, 1);
                  return (
                    <div key={i} className="flex-1 min-w-0 flex flex-col items-center gap-1">
                      <div className="w-full min-h-[4px] rounded-t bg-emerald-500/80" style={{ height: `${Math.max(4, (v / maxVal) * 72)}px` }} />
                      <span className="text-[10px] text-slate-500">{["6d", "5d", "4d", "3d", "2d", "1d", "Today"][i]}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-sm text-slate-400">No data</p>
            )}
          </div>
        </div>
      </section>

      <VersionFooter />
    </div>
  );
}
