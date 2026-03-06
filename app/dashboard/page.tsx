"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type Summary = {
  todaySales: number;
  todayProfit: number;
  grossMargin: number;
  stockValue: number;
  dealerOutstanding: number;
  cashInHand: number;
  last7DaysProfit?: number[];
};

type CharitySummary = {
  totalZakatPaid: number;
  totalCharityGiven: number;
  charityThisMonth: number;
  charityThisYear: number;
};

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
  type: "HIGH_DEMAND" | "LOW_PROFIT" | "DEAD_STOCK" | "PRICE_INCREASE";
  title: string;
  message: string;
  variantId?: number;
  model?: string;
  priceIncrease?: number;
  suggestedPrice?: number;
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

const cardClass =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-md transition-shadow";

function Last7DaysChart({ values }: { values: number[] }) {
  const maxVal = Math.max(...values, 1);
  const dayLabels = ["6d", "5d", "4d", "3d", "2d", "1d", "Today"];
  return (
    <div className="mt-4">
      <p className="text-xs font-medium text-slate-500 mb-2">Last 7 days profit</p>
      <div className="flex items-end gap-1.5 h-16">
        {values.map((v, i) => (
          <div key={i} className="flex-1 min-w-0 flex flex-col items-center gap-1">
            <div
              className="w-full min-h-[4px] rounded-t bg-emerald-500/80 transition-all"
              style={{ height: `${Math.max(4, (v / maxVal) * 56)}px` }}
            />
            <span className="text-[10px] text-slate-500 truncate w-full text-center">
              {dayLabels[i]}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function WidgetSkeleton() {
  return (
    <div className={cardClass}>
      <div className="h-3 w-24 rounded bg-slate-200 animate-pulse" />
      <div className="h-8 w-28 rounded bg-slate-200 animate-pulse mt-3" />
    </div>
  );
}

export default function Dashboard() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [topModels, setTopModels] = useState<TopModel[]>([]);
  const [topStaff, setTopStaff] = useState<TopStaff[]>([]);
  const [deadStock, setDeadStock] = useState<DeadStockItem[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [aiCards, setAICards] = useState<AICard[]>([]);
  const [charitySummary, setCharitySummary] = useState<CharitySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [summaryRes, modelsRes, staffRes, deadRes, alertsRes, financeRes, aiCardsRes, charityRes] =
        await Promise.all([
          fetch("/api/dashboard/summary", { credentials: "include" }),
          fetch("/api/dashboard/top-models", { credentials: "include" }),
          fetch("/api/dashboard/top-staff", { credentials: "include" }),
          fetch("/api/dashboard/dead-stock", { credentials: "include" }),
          fetch("/api/dashboard/alerts", { credentials: "include" }),
          fetch("/api/dashboard/finance", { credentials: "include" }),
          fetch("/api/dashboard/ai-cards", { credentials: "include" }),
          fetch("/api/islamic-finance/charity/summary", { credentials: "include" }),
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
        last7DaysProfit: Array.isArray(summaryData.last7DaysProfit)
          ? summaryData.last7DaysProfit
          : [],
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
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <WidgetSkeleton key={i} />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className={cardClass}>
            <div className="h-4 w-32 rounded bg-slate-200 animate-pulse mb-4" />
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-12 rounded bg-slate-100 animate-pulse" />
              ))}
            </div>
          </div>
          <div className={cardClass}>
            <div className="h-4 w-32 rounded bg-slate-200 animate-pulse mb-4" />
            <div className="space-y-2">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-10 rounded bg-slate-100 animate-pulse" />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <h2 className="text-lg font-semibold text-slate-900">Something went wrong</h2>
        <p className="text-slate-600 mt-2">{error}</p>
        <button
          type="button"
          onClick={fetchAll}
          className="mt-4 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
        >
          Try again
        </button>
      </div>
    );
  }

  const s = summary!;
  const maxFinancial = Math.max(s.stockValue, s.dealerOutstanding, s.cashInHand, 1);
  const last7Profit = s.last7DaysProfit ?? [];

  return (
    <div className="space-y-6">
      {/* Section 1: Insights Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className={`${cardClass} border-l-4 border-l-emerald-500`}>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Today Profit</p>
          <p
            className={`text-2xl font-bold mt-1 ${
              s.todayProfit >= 0 ? "text-emerald-700" : "text-rose-700"
            }`}
          >
            {formatCurrency(s.todayProfit)} PKR
          </p>
        </div>
        <div className={`${cardClass} border-l-4 border-l-blue-500`}>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Gross Margin</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{s.grossMargin.toFixed(1)}%</p>
        </div>
        <div className={`${cardClass} border-l-4 border-l-slate-600`}>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Today Sales</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {formatCurrency(s.todaySales)} PKR
          </p>
        </div>
      </div>

      {/* Islamic Finance / Charity Cards */}
      {charitySummary && (
        <div className="space-y-3">
          <h3 className="font-semibold text-slate-900">Charity & Zakat</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link href="/reports/zakat" className={`${cardClass} border-l-4 border-l-amber-500 hover:shadow-md`}>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Total Zakat Paid</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrency(charitySummary.totalZakatPaid)} PKR</p>
            </Link>
            <Link href="/reports/charity" className={`${cardClass} border-l-4 border-l-emerald-500 hover:shadow-md`}>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Total Charity Given</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrency(charitySummary.totalCharityGiven)} PKR</p>
            </Link>
            <Link href="/reports/charity" className={`${cardClass} border-l-4 border-l-teal-500 hover:shadow-md`}>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Charity This Month</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{formatCurrency(charitySummary.charityThisMonth)} PKR</p>
            </Link>
            <Link href="/reports/charity" className={`${cardClass} border-l-4 border-l-cyan-500 hover:shadow-md`}>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Charity This Year</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{formatCurrency(charitySummary.charityThisYear)} PKR</p>
            </Link>
          </div>
        </div>
      )}

      {/* AI Business Assistant Cards */}
      {charitySummary && (
        <div className="space-y-3">
          <h3 className="font-semibold text-slate-900">Charity & Zakat</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link href="/reports/zakat" className={`${cardClass} border-l-4 border-l-amber-500 hover:shadow-md`}>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Total Zakat Paid</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrency(charitySummary.totalZakatPaid)} PKR</p>
            </Link>
            <Link href="/reports/charity" className={`${cardClass} border-l-4 border-l-emerald-500 hover:shadow-md`}>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Total Charity Given</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrency(charitySummary.totalCharityGiven)} PKR</p>
            </Link>
            <Link href="/reports/charity" className={`${cardClass} border-l-4 border-l-teal-500 hover:shadow-md`}>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Charity This Month</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{formatCurrency(charitySummary.charityThisMonth)} PKR</p>
            </Link>
            <Link href="/reports/charity" className={`${cardClass} border-l-4 border-l-cyan-500 hover:shadow-md`}>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Charity This Year</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{formatCurrency(charitySummary.charityThisYear)} PKR</p>
            </Link>
          </div>
        </div>
      )}

      {aiCards.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-semibold text-slate-900">AI Business Assistant</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {aiCards.map((c) => (
              <div
                key={c.id}
                className={`rounded-xl border p-4 ${
                  c.type === "PRICE_INCREASE"
                    ? "border-violet-200 bg-violet-50"
                    : c.type === "HIGH_DEMAND"
                      ? "border-emerald-200 bg-emerald-50"
                      : c.type === "LOW_PROFIT"
                        ? "border-amber-200 bg-amber-50"
                        : "border-rose-200 bg-rose-50"
                }`}
              >
                <p className="text-xs font-medium text-slate-600 uppercase tracking-wide">
                  {c.title}
                </p>
                <p className="mt-1 text-sm font-medium text-slate-800">{c.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7-day profit chart */}
      {last7Profit.length > 0 && (
        <div className={cardClass}>
          <Last7DaysChart values={last7Profit} />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Section 2: Top Models */}
        <div className={cardClass}>
          <h3 className="font-semibold text-slate-900 mb-4">Top Models</h3>
          <div className="space-y-3">
            {topModels.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">No sales this month</p>
            ) : (
              topModels.slice(0, 5).map((m) => (
                <div
                  key={m.variantId}
                  className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 hover:bg-slate-50"
                >
                  <div className="w-12 h-12 rounded-xl bg-slate-200 flex items-center justify-center shrink-0">
                    <svg
                      className="w-6 h-6 text-slate-500"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z"
                      />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-800 truncate">{m.model}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Profit: {formatCurrency(m.totalProfit)} · Sales: {m.unitsSold ?? 0}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-emerald-600 shrink-0">
                    +{formatCurrency(m.totalProfit)}
                  </span>
                </div>
              ))
            )}
          </div>
          <Link
            href="/reports/top-profit-models"
            className="mt-3 block text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            View all →
          </Link>
        </div>

        {/* Section 3: Top Staff */}
        <div className={cardClass}>
          <h3 className="font-semibold text-slate-900 mb-4">Top Staff</h3>
          <div className="space-y-3">
            {topStaff.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">No staff sales this month</p>
            ) : (
              topStaff.slice(0, 5).map((st) => (
                <div
                  key={st.staffId}
                  className="flex items-center gap-3 p-3 rounded-xl border border-slate-100 hover:bg-slate-50"
                >
                  <div className="w-12 h-12 rounded-full bg-slate-300 flex items-center justify-center text-base font-semibold text-slate-600 shrink-0">
                    {st.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-800 truncate">{st.name}</p>
                    <p className="text-sm font-medium text-emerald-700 mt-0.5">
                      {formatCurrency(st.salesAmount)} PKR
                    </p>
                    <p className="text-xs text-slate-500">{st.salesCount} Sales</p>
                  </div>
                </div>
              ))
            )}
          </div>
          <Link
            href="/staff/leaderboard"
            className="mt-3 block text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            View all →
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Section 4: Dead Stock */}
        <div className={cardClass}>
          <h3 className="font-semibold text-slate-900 mb-4">Dead Stock</h3>
          <div className="space-y-2">
            {deadStock.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">No dead stock</p>
            ) : (
              deadStock.slice(0, 5).map((d) => (
                <div
                  key={d.variantId}
                  className="flex items-center justify-between py-3 px-3 rounded-xl bg-amber-50 border border-amber-100"
                >
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-800 truncate">{d.model}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {d.stockQty} in stock · {d.daysInStock ?? 0} days
                    </p>
                  </div>
                  <span className="text-xs font-medium text-amber-700 shrink-0 ml-2">
                    {d.neverSold ? "Never sold" : `${d.monthsSinceLastSale} months unsold`}
                  </span>
                </div>
              ))
            )}
          </div>
          <Link
            href="/inventory"
            className="mt-3 block text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            Manage stock →
          </Link>
        </div>

        {/* Section 5: AI Alerts */}
        <div className={cardClass}>
          <h3 className="font-semibold text-slate-900 mb-4">AI Alerts</h3>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {alerts.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">No alerts</p>
            ) : (
              alerts.slice(0, 8).map((a) => (
                <div
                  key={a.id}
                  className={`flex gap-2 p-2.5 rounded-lg text-sm ${
                    a.type === "urgent"
                      ? "bg-rose-50 border border-rose-100"
                      : a.type === "warning"
                        ? "bg-amber-50 border border-amber-100"
                        : a.type === "stock"
                          ? "bg-blue-50 border border-blue-100"
                          : "bg-slate-50 border border-slate-100"
                  }`}
                >
                  <span
                    className={`shrink-0 font-medium ${
                      a.type === "urgent"
                        ? "text-rose-700"
                        : a.type === "warning"
                          ? "text-amber-700"
                          : a.type === "stock"
                            ? "text-blue-700"
                            : "text-slate-600"
                    }`}
                  >
                    {a.title}:
                  </span>
                  <span className="text-slate-700">{a.message}</span>
                </div>
              ))
            )}
          </div>
          {alerts.some((a) => a.type === "urgent" && a.message.includes("Stock mismatch")) && (
            <Link
              href="/reports/audit"
              className="mt-3 block text-sm font-medium text-rose-600 hover:text-rose-700"
            >
              Review audit →
            </Link>
          )}
        </div>
      </div>

      {/* Section 6: Financial Summary */}
      <div className={cardClass}>
        <h3 className="font-semibold text-slate-900 mb-4">Financial Summary</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Dealer Balance
            </p>
            <p className="text-xl font-bold text-amber-700 mt-1">
              {formatCurrency(s.dealerOutstanding)} PKR
            </p>
            <div className="mt-2 h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-amber-500"
                style={{
                  width: `${Math.min(100, (s.dealerOutstanding / maxFinancial) * 100)}%`,
                }}
              />
            </div>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Cash in Hand
            </p>
            <p className="text-xl font-bold text-emerald-700 mt-1">
              {formatCurrency(s.cashInHand)} PKR
            </p>
            <div className="mt-2 h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{
                  width: `${Math.min(100, (s.cashInHand / maxFinancial) * 100)}%`,
                }}
              />
            </div>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
              Total Stock Value
            </p>
            <p className="text-xl font-bold text-slate-900 mt-1">
              {formatCurrency(s.stockValue)} PKR
            </p>
            <div className="mt-2 h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-slate-600"
                style={{
                  width: `${Math.min(100, (s.stockValue / maxFinancial) * 100)}%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
