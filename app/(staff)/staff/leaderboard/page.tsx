"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type RankRow = {
  rank: number;
  staffId: number;
  staffName: string;
  salesAmount: number;
  phonesSold: number;
  profitGenerated: number;
  invoicesCreated: number;
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

export default function StaffLeaderboardPage() {
  const [ranking, setRanking] = useState<RankRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("month");
  const [error, setError] = useState<string | null>(null);

  const fetchRanking = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/staff/performance/ranking?period=${period}`,
        { credentials: "include" }
      );
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setRanking(data.ranking ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
      setRanking([]);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    fetchRanking();
  }, [fetchRanking]);

  const topSales = [...ranking].sort((a, b) => b.salesAmount - a.salesAmount).slice(0, 5);
  const topProfit = [...ranking].sort((a, b) => b.profitGenerated - a.profitGenerated).slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link href="/staff" className="text-sm text-slate-500 hover:text-slate-700 mb-1 inline-block">
            ← Staff
          </Link>
          <h1 className="text-xl font-bold text-slate-900">Staff Leaderboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Top sales and profit performers
          </p>
        </div>
        <select
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="px-4 py-2 text-sm rounded-lg border border-slate-200 bg-white"
        >
          <option value="week">Last 7 days</option>
          <option value="month">This month</option>
          <option value="quarter">Last 3 months</option>
        </select>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <h2 className="px-4 py-3 bg-slate-50 font-semibold text-slate-900 border-b border-slate-200">
            Top Sales Staff
          </h2>
          <div className="divide-y divide-slate-100">
            {loading ? (
              <div className="px-4 py-8 text-center text-slate-500">Loading…</div>
            ) : topSales.length === 0 ? (
              <div className="px-4 py-8 text-center text-slate-500">No data</div>
            ) : (
              topSales.map((r, i) => (
                <div key={r.staffId} className="px-4 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                        i === 0 ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {i + 1}
                    </span>
                    <span className="font-medium text-slate-800">{r.staffName}</span>
                  </div>
                  <span className="font-semibold text-slate-900">
                    {formatCurrency(r.salesAmount)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <h2 className="px-4 py-3 bg-slate-50 font-semibold text-slate-900 border-b border-slate-200">
            Top Profit Staff
          </h2>
          <div className="divide-y divide-slate-100">
            {loading ? (
              <div className="px-4 py-8 text-center text-slate-500">Loading…</div>
            ) : topProfit.length === 0 ? (
              <div className="px-4 py-8 text-center text-slate-500">No data</div>
            ) : (
              topProfit.map((r, i) => (
                <div key={r.staffId} className="px-4 py-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                        i === 0 ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {i + 1}
                    </span>
                    <span className="font-medium text-slate-800">{r.staffName}</span>
                  </div>
                  <span
                    className={`font-semibold ${
                      r.profitGenerated >= 0 ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {formatCurrency(r.profitGenerated)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
