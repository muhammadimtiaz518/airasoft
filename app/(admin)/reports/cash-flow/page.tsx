"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type CashFlowData = {
  operating: {
    profit: number;
    changeReceivables: number;
    changePayables: number;
    total: number;
  };
  investing: {
    assetPurchases: number;
    total: number;
  };
  financing: {
    capitalInjection: number;
    withdrawals: number;
    total: number;
  };
  openingCash: number;
  closingCash: number;
  netCashFlow: number;
  from: string;
  to: string;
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

export default function CashFlowPage() {
  const { from: defaultFrom, to: defaultTo } = getDefaultDates();
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [data, setData] = useState<CashFlowData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ from, to });
      const res = await fetch(`/api/reports/cash-flow?${params}`);
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? "Failed to fetch report");
      }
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
          <h1 className="text-xl font-semibold text-slate-900">Cash Flow Statement</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Operating, investing, and financing activities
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
              {/* Operating Activities */}
              <tr className="bg-slate-50">
                <td className="px-4 py-3 font-semibold text-slate-900">
                  Operating Activities
                </td>
                <td className="px-4 py-3 text-right font-semibold text-slate-900 w-44">Amount</td>
              </tr>
              <tr className="border-b border-slate-100">
                <td className="px-4 py-2.5 pl-8 text-slate-700">Profit</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-slate-800">
                  {loading ? "—" : data ? formatCurrency(data.operating.profit) : "—"}
                </td>
              </tr>
              <tr className="border-b border-slate-100">
                <td className="px-4 py-2.5 pl-8 text-slate-700">Changes in receivables</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-slate-800">
                  {loading ? "—" : data ? formatCurrency(data.operating.changeReceivables) : "—"}
                </td>
              </tr>
              <tr className="border-b border-slate-100">
                <td className="px-4 py-2.5 pl-8 text-slate-700">Changes in payables</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-slate-800">
                  {loading ? "—" : data ? formatCurrency(data.operating.changePayables) : "—"}
                </td>
              </tr>
              <tr className="border-b-2 border-slate-200 bg-slate-50/50">
                <td className="px-4 py-3 pl-8 font-semibold text-slate-900">
                  Net cash from operating
                </td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                  {loading ? "—" : data ? formatCurrency(data.operating.total) : "—"}
                </td>
              </tr>

              {/* Investing Activities */}
              <tr className="bg-slate-50">
                <td className="px-4 py-3 font-semibold text-slate-900">
                  Investing Activities
                </td>
                <td className="px-4 py-3 text-right font-semibold text-slate-900 w-44">Amount</td>
              </tr>
              <tr className="border-b border-slate-100">
                <td className="px-4 py-2.5 pl-8 text-slate-700">Asset purchases</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-slate-800">
                  {loading ? "—" : data ? formatCurrency(data.investing.assetPurchases) : "—"}
                </td>
              </tr>
              <tr className="border-b-2 border-slate-200 bg-slate-50/50">
                <td className="px-4 py-3 pl-8 font-semibold text-slate-900">
                  Net cash from investing
                </td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                  {loading ? "—" : data ? formatCurrency(data.investing.total) : "—"}
                </td>
              </tr>

              {/* Financing Activities */}
              <tr className="bg-slate-50">
                <td className="px-4 py-3 font-semibold text-slate-900">
                  Financing Activities
                </td>
                <td className="px-4 py-3 text-right font-semibold text-slate-900 w-44">Amount</td>
              </tr>
              <tr className="border-b border-slate-100">
                <td className="px-4 py-2.5 pl-8 text-slate-700">Capital injection</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-slate-800">
                  {loading ? "—" : data ? formatCurrency(data.financing.capitalInjection) : "—"}
                </td>
              </tr>
              <tr className="border-b border-slate-100">
                <td className="px-4 py-2.5 pl-8 text-slate-700">Withdrawals</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-slate-800">
                  {loading ? "—" : data ? formatCurrency(data.financing.withdrawals) : "—"}
                </td>
              </tr>
              <tr className="border-b-2 border-slate-200 bg-slate-50/50">
                <td className="px-4 py-3 pl-8 font-semibold text-slate-900">
                  Net cash from financing
                </td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                  {loading ? "—" : data ? formatCurrency(data.financing.total) : "—"}
                </td>
              </tr>

              {/* Summary */}
              <tr className="bg-slate-100">
                <td className="px-4 py-3 font-semibold text-slate-900">Net Cash Flow</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                  {loading ? "—" : data ? formatCurrency(data.netCashFlow) : "—"}
                </td>
              </tr>
              <tr className="border-b border-slate-200">
                <td className="px-4 py-2.5 pl-8 text-slate-700">Opening Cash</td>
                <td className="px-4 py-2.5 text-right tabular-nums text-slate-800">
                  {loading ? "—" : data ? formatCurrency(data.openingCash) : "—"}
                </td>
              </tr>
              <tr className="bg-slate-100">
                <td className="px-4 py-3 pl-8 font-semibold text-slate-900">Closing Cash</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                  {loading ? "—" : data ? formatCurrency(data.closingCash) : "—"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {data && (
        <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 text-sm text-slate-600">
          Report period: {data.from} to {data.to}
        </div>
      )}
    </div>
  );
}
