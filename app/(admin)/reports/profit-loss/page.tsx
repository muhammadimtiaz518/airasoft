"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type PnLItem = { code: string; name: string; amount: number };

type ProfitLossData = {
  incomeItems: PnLItem[];
  expenseItems: PnLItem[];
  totalIncome: number;
  totalExpense: number;
  netProfit: number;
  from: string | null;
  to: string | null;
};

const inputBase =
  "px-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-200 focus:border-slate-300 transition-all";

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

function getDefaultDates() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  return {
    from: start.toISOString().slice(0, 10),
    to: now.toISOString().slice(0, 10),
  };
}

export default function ProfitLossPage() {
  const { from: defaultFrom, to: defaultTo } = getDefaultDates();
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [data, setData] = useState<ProfitLossData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ from, to });
      const res = await fetch(`/api/reports/profit-loss?${params}`);
      if (!res.ok) throw new Error("Failed to fetch report");
      const json = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load report");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    fetchReport();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link
            href="/reports"
            className="text-sm font-medium text-slate-500 hover:text-slate-700 mb-1 inline-block"
          >
            ← Reports
          </Link>
          <h1 className="text-xl font-semibold text-slate-900">Profit & Loss</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Income, expenses, and net profit from journal entries
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <form onSubmit={handleApply} className="flex flex-wrap items-end gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">From</label>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className={inputBase}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">To</label>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className={inputBase}
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {loading ? "Loading…" : "Apply"}
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <tbody>
              {/* INCOME */}
              <tr className="bg-slate-50">
                <td className="px-4 py-3 font-semibold text-slate-900">INCOME</td>
                <td className="px-4 py-3 text-right font-semibold text-slate-900 w-44">Amount</td>
              </tr>
              {loading ? (
                <tr>
                  <td colSpan={2} className="px-4 py-8 text-center text-slate-500">
                    Loading…
                  </td>
                </tr>
              ) : data?.incomeItems.length ? (
                data.incomeItems.map((item) => (
                  <tr key={item.code} className="border-b border-slate-100">
                    <td className="px-4 py-2.5 pl-8">
                      <span className="font-mono text-slate-700">{item.code}</span>
                      <span className="text-slate-600 ml-2">{item.name}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-emerald-600">
                      {formatCurrency(item.amount)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr className="border-b border-slate-100">
                  <td colSpan={2} className="px-4 py-2.5 pl-8 text-slate-500">
                    No income in period
                  </td>
                </tr>
              )}
              <tr className="border-b-2 border-slate-200 bg-slate-50/50">
                <td className="px-4 py-3 pl-8 font-semibold text-slate-900">Total Income</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-600">
                  {loading ? "—" : data ? formatCurrency(data.totalIncome) : "—"}
                </td>
              </tr>

              {/* EXPENSE */}
              <tr className="bg-slate-50">
                <td className="px-4 py-3 font-semibold text-slate-900">EXPENSE</td>
                <td className="px-4 py-3 text-right font-semibold text-slate-900 w-44">Amount</td>
              </tr>
              {data?.expenseItems.length ? (
                data.expenseItems.map((item) => (
                  <tr key={item.code} className="border-b border-slate-100">
                    <td className="px-4 py-2.5 pl-8">
                      <span className="font-mono text-slate-700">{item.code}</span>
                      <span className="text-slate-600 ml-2">{item.name}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-rose-600">
                      ({formatCurrency(item.amount)})
                    </td>
                  </tr>
                ))
              ) : (
                <tr className="border-b border-slate-100">
                  <td colSpan={2} className="px-4 py-2.5 pl-8 text-slate-500">
                    No expenses in period
                  </td>
                </tr>
              )}
              <tr className="border-b-2 border-slate-200 bg-slate-50/50">
                <td className="px-4 py-3 pl-8 font-semibold text-slate-900">Total Expense</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums text-rose-600">
                  {loading ? "—" : data ? `(${formatCurrency(data.totalExpense)})` : "—"}
                </td>
              </tr>

              {/* NET PROFIT */}
              <tr className="bg-slate-100">
                <td className="px-4 py-3 font-semibold text-slate-900">Net Profit</td>
                <td
                  className={`px-4 py-3 text-right font-semibold tabular-nums ${
                    data && data.netProfit < 0 ? "text-rose-600" : "text-slate-900"
                  }`}
                >
                  {loading ? "—" : data ? formatCurrency(data.netProfit) : "—"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {data && (data.from || data.to) && (
        <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 text-sm text-slate-600">
          Report period: {data.from} to {data.to}
        </div>
      )}
    </div>
  );
}
