"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type DashboardData = {
  topProfitModel: {
    model: string;
    totalSales: number;
    totalProfit: number;
    unitsSold: number;
  } | null;
  deadStockModels: { variantId: number; model: string; stockQty: number }[];
  staffRanking: { staffName: string; salesAmount: number; profitGenerated: number }[];
  alerts: { type: string; message: string; severity: string }[];
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

const cardClass =
  "rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-md transition-shadow";

export default function AIDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/dashboard", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch");
      const json = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading) {
    return (
      <div className="space-y-6 p-6">
        <h1 className="text-xl font-bold text-slate-900">AI Business Intelligence</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className={cardClass}>
              <div className="h-4 w-32 rounded bg-slate-200 animate-pulse" />
              <div className="h-8 w-24 rounded bg-slate-100 animate-pulse mt-3" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <h1 className="text-xl font-bold text-slate-900">AI Business Intelligence</h1>
        <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-rose-700">
          {error}
        </div>
        <button
          onClick={fetchData}
          className="mt-4 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
        >
          Retry
        </button>
      </div>
    );
  }

  const d = data!;

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">AI Business Intelligence</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Intelligent insights for your shop
          </p>
        </div>
        <Link
          href="/reports/ai-daily"
          className="text-sm font-medium text-slate-600 hover:text-slate-800"
        >
          Daily Report →
        </Link>
      </div>

      {d.alerts.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <h2 className="font-semibold text-amber-900 mb-2">AI Alerts</h2>
          <ul className="space-y-1">
            {d.alerts.map((a, i) => (
              <li key={i} className="text-sm text-amber-800">
                • {a.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className={cardClass}>
          <h2 className="text-sm font-medium text-slate-500 uppercase">Top Profit Model</h2>
          {d.topProfitModel ? (
            <div className="mt-2">
              <p className="font-semibold text-slate-900 truncate" title={d.topProfitModel.model}>
                {d.topProfitModel.model}
              </p>
              <p className="text-lg font-bold text-emerald-600 mt-1">
                {formatCurrency(d.topProfitModel.totalProfit)} profit
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                {d.topProfitModel.unitsSold} sold • {formatCurrency(d.topProfitModel.totalSales)} sales
              </p>
            </div>
          ) : (
            <p className="mt-2 text-slate-500 text-sm">No sales data in last 30 days</p>
          )}
        </div>

        <div className={cardClass}>
          <h2 className="text-sm font-medium text-slate-500 uppercase">Dead Stock Alert</h2>
          {d.deadStockModels.length > 0 ? (
            <div className="mt-2">
              <p className="font-semibold text-amber-700">
                {d.deadStockModels.length} model{d.deadStockModels.length !== 1 ? "s" : ""} not sold in 30 days
              </p>
              <ul className="mt-2 space-y-1 text-sm text-slate-600 max-h-24 overflow-y-auto">
                {d.deadStockModels.slice(0, 5).map((m) => (
                  <li key={m.variantId} className="truncate">
                    {m.model} ({m.stockQty} in stock)
                  </li>
                ))}
              </ul>
              {d.deadStockModels.length > 5 && (
                <p className="text-xs text-slate-500 mt-1">
                  +{d.deadStockModels.length - 5} more
                </p>
              )}
            </div>
          ) : (
            <p className="mt-2 text-emerald-600 text-sm">All stock moving</p>
          )}
        </div>

        <div className={cardClass}>
          <h2 className="text-sm font-medium text-slate-500 uppercase">Staff Performance</h2>
          {d.staffRanking.length > 0 ? (
            <div className="mt-2 space-y-2">
              {d.staffRanking.slice(0, 3).map((s, i) => (
                <div key={i} className="flex justify-between items-center text-sm">
                  <span className="font-medium text-slate-800 truncate max-w-[120px]">
                    {s.staffName}
                  </span>
                  <span className="text-emerald-600 font-medium">
                    {formatCurrency(s.profitGenerated)}
                  </span>
                </div>
              ))}
              <Link
                href="/staff/leaderboard"
                className="text-xs text-slate-500 hover:text-slate-700 mt-1 inline-block"
              >
                View full ranking →
              </Link>
            </div>
          ) : (
            <p className="mt-2 text-slate-500 text-sm">No staff sales data</p>
          )}
        </div>

        <div className={cardClass}>
          <h2 className="text-sm font-medium text-slate-500 uppercase">Price Suggestions</h2>
          <p className="mt-2 text-sm text-slate-600">
            Get AI price suggestions per product from the product or inventory page.
          </p>
          <Link
            href="/reports/top-profit-models"
            className="text-xs text-slate-500 hover:text-slate-700 mt-2 inline-block"
          >
            View top profit models →
          </Link>
        </div>

        <div className={cardClass}>
          <h2 className="text-sm font-medium text-slate-500 uppercase">Risk Alerts</h2>
          {d.alerts.length > 0 ? (
            <p className="mt-2 text-sm text-amber-700">
              {d.alerts.length} alert{d.alerts.length !== 1 ? "s" : ""} require attention
            </p>
          ) : (
            <p className="mt-2 text-emerald-600 text-sm">No risk alerts</p>
          )}
          <Link
            href="/reports/audit"
            className="text-xs text-slate-500 hover:text-slate-700 mt-2 inline-block"
          >
            View audit report →
          </Link>
        </div>

        <div className={cardClass}>
          <h2 className="text-sm font-medium text-slate-500 uppercase">Quick Links</h2>
          <div className="mt-2 space-y-2 text-sm">
            <Link href="/reports/top-profit-models" className="block text-slate-600 hover:text-slate-900">
              Profit Analysis
            </Link>
            <Link href="/reports/stock-summary" className="block text-slate-600 hover:text-slate-900">
              Stock Summary
            </Link>
            <Link href="/staff/leaderboard" className="block text-slate-600 hover:text-slate-900">
              Staff Performance
            </Link>
            <Link href="/reports/audit" className="block text-slate-600 hover:text-slate-900">
              Stock Audit Report
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
