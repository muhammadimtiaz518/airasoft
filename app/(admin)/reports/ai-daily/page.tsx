"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type AIReport = {
  fastSelling: { variantId: number; model: string; unitsSold: number; currentStock: number; message: string }[];
  slowSelling: { variantId: number; model: string; message: string }[];
  stockLowAlerts: { variantId: number; model: string; currentStock: number; message: string }[];
  restockRecommendations: { variantId: number; model: string; avgMonthlySales: number; recommendedRestock: number; message: string }[];
  topProfitProducts: { variantId: number; model: string; totalProfit: number; unitsSold: number }[];
  dealerBuyingPatterns: { dealerId: number; dealerName: string; topBrand: string; units: number; suggestion: string }[];
  salesForecast: { variantId: number; model: string; predictedDemand: number; basedOnMonthlyAvg: number; message: string }[];
  dailySummary: string[];
  smartStockSuggestions?: { variantId: number; model: string; recommendedRestock: number; message: string }[];
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function AIDailyReportPage() {
  const [report, setReport] = useState<AIReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/ai/retail-insights")
      .then((r) => r.json())
      .then((data) => setReport(data))
      .catch(() => setReport(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <span className="text-slate-500">Loading AI insights…</span>
      </div>
    );
  }

  const restock = report?.restockRecommendations ?? report?.smartStockSuggestions ?? [];
  const r = {
    fastSelling: report?.fastSelling ?? [],
    slowSelling: report?.slowSelling ?? [],
    stockLowAlerts: report?.stockLowAlerts ?? [],
    restockRecommendations: restock,
    topProfitProducts: report?.topProfitProducts ?? [],
    dealerBuyingPatterns: report?.dealerBuyingPatterns ?? [],
    salesForecast: report?.salesForecast ?? [],
    dailySummary: report?.dailySummary ?? [],
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/reports" className="text-slate-500 hover:text-slate-700">
            ← Reports
          </Link>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Daily AI Report</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {new Date().toLocaleDateString("en", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
          </div>
        </div>
        <Link
          href="/dashboard"
          className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 hover:bg-slate-50"
        >
          Dashboard
        </Link>
      </div>

      {/* Today's Summary */}
      {r.dailySummary && r.dailySummary.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-6">
          <h3 className="font-semibold text-slate-900 mb-3">Today&apos;s Insights</h3>
          <div className="flex flex-wrap gap-2">
            {r.dailySummary.map((msg, i) => (
              <span
                key={i}
                className="inline-flex items-center px-4 py-2 rounded-lg text-sm bg-white border border-slate-200 text-slate-700 font-medium"
              >
                {msg}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Fast Selling */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-amber-50">
            <h3 className="font-semibold text-slate-900">⚡ Fast Selling Products</h3>
            <p className="text-xs text-slate-500 mt-0.5">Sales above average in last 30 days</p>
          </div>
          <div className="p-5">
            {r.fastSelling.length === 0 ? (
              <p className="text-sm text-slate-500">No fast-selling products.</p>
            ) : (
              <ul className="space-y-2">
                {r.fastSelling.map((f, i) => (
                  <li key={i} className="text-sm text-amber-800 bg-amber-50 rounded-lg px-3 py-2">
                    {f.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Slow Selling */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50">
            <h3 className="font-semibold text-slate-900">⚠ Slow Selling Products</h3>
            <p className="text-xs text-slate-500 mt-0.5">No sales in last 30 days</p>
          </div>
          <div className="p-5">
            {r.slowSelling.length === 0 ? (
              <p className="text-sm text-slate-500">All products have activity.</p>
            ) : (
              <ul className="space-y-2">
                {r.slowSelling.map((s, i) => (
                  <li key={i} className="text-sm text-slate-600 bg-slate-50 rounded-lg px-3 py-2">
                    {s.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Stock Low */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-rose-50">
            <h3 className="font-semibold text-slate-900">📦 Low Stock Alerts</h3>
            <p className="text-xs text-slate-500 mt-0.5">Stock below minimum level</p>
          </div>
          <div className="p-5">
            {r.stockLowAlerts.length === 0 ? (
              <p className="text-sm text-slate-500">All stock levels adequate.</p>
            ) : (
              <ul className="space-y-2">
                {r.stockLowAlerts.map((s, i) => (
                  <li key={i} className="text-sm text-rose-800 bg-rose-50 rounded-lg px-3 py-2">
                    {s.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Restock Recommendations */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-amber-50">
            <h3 className="font-semibold text-slate-900">📦 Smart Restock</h3>
            <p className="text-xs text-slate-500 mt-0.5">Based on average monthly sales</p>
          </div>
          <div className="p-5">
            {r.restockRecommendations.length === 0 ? (
              <p className="text-sm text-slate-500">No restock recommendations.</p>
            ) : (
              <ul className="space-y-2">
                {r.restockRecommendations.map((item, i) => (
                  <li key={i} className="text-sm text-amber-800 bg-amber-50 rounded-lg px-3 py-2">
                    {item.message}
                    {"variantId" in item && "recommendedRestock" in item && (
                      <Link
                        href={`/purchase?variantId=${item.variantId}&quantity=${item.recommendedRestock}`}
                        className="ml-2 text-amber-700 font-medium hover:underline"
                      >
                        Restock →
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Top Profit */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-emerald-50">
            <h3 className="font-semibold text-slate-900">💰 Top Profit Models</h3>
            <p className="text-xs text-slate-500 mt-0.5">IMEI profit by product</p>
          </div>
          <div className="p-5">
            {r.topProfitProducts.length === 0 ? (
              <p className="text-sm text-slate-500">No profit data yet.</p>
            ) : (
              <ul className="space-y-2">
                {r.topProfitProducts.map((p, i) => (
                  <li key={i} className="text-sm text-emerald-800 flex justify-between bg-emerald-50 rounded-lg px-3 py-2">
                    <span>{p.model}</span>
                    <span className="font-semibold">{formatCurrency(p.totalProfit)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Dealer Patterns */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-blue-50">
            <h3 className="font-semibold text-slate-900">📊 Dealer Demand Patterns</h3>
            <p className="text-xs text-slate-500 mt-0.5">Frequently bought brands</p>
          </div>
          <div className="p-5">
            {r.dealerBuyingPatterns.length === 0 ? (
              <p className="text-sm text-slate-500">No dealer patterns yet.</p>
            ) : (
              <ul className="space-y-2">
                {r.dealerBuyingPatterns.map((d, i) => (
                  <li key={i} className="text-sm text-blue-800 bg-blue-50 rounded-lg px-3 py-2">
                    {d.suggestion}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Sales Forecast */}
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden lg:col-span-2">
          <div className="px-5 py-4 border-b border-slate-200 bg-indigo-50">
            <h3 className="font-semibold text-slate-900">📈 Predictive Sales Forecast</h3>
            <p className="text-xs text-slate-500 mt-0.5">Next month predicted demand based on past data</p>
          </div>
          <div className="p-5">
            {r.salesForecast.length === 0 ? (
              <p className="text-sm text-slate-500">No forecast data yet.</p>
            ) : (
              <ul className="space-y-2">
                {r.salesForecast.map((s, i) => (
                  <li key={i} className="text-sm text-indigo-800 bg-indigo-50 rounded-lg px-3 py-2">
                    {s.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
