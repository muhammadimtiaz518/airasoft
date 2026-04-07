"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type BsItem = { code: string; name: string; balance: number };

type BalanceSheetData = {
  assetItems: BsItem[];
  liabilityItems: BsItem[];
  equityItems: BsItem[];
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  netProfit: number;
  totalLiabilitiesAndEquity: number;
  difference: number;
  asOf: string | null;
};

const inputBase =
  "px-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-200 focus:border-slate-300 transition-all";

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

export default function BalanceSheetPage() {
  const [asOf, setAsOf] = useState(() => new Date().toISOString().slice(0, 10));
  const [data, setData] = useState<BalanceSheetData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ asOf });
      const res = await fetch(`/api/reports/balance-sheet?${params}`);
      if (!res.ok) throw new Error("Failed to fetch report");
      const json = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load report");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [asOf]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    fetchReport();
  };

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div>
          <Link
            href="/reports"
            className="text-sm font-medium text-slate-500 hover:text-slate-700 mb-1 inline-block"
          >
            ← Reports
          </Link>
          <h1 className="text-xl font-semibold text-slate-900">Balance Sheet</h1>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-slate-500">
          Loading…
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="space-y-6">
        <div>
          <Link
            href="/reports"
            className="text-sm font-medium text-slate-500 hover:text-slate-700 mb-1 inline-block"
          >
            ← Reports
          </Link>
          <h1 className="text-xl font-semibold text-slate-900">Balance Sheet</h1>
        </div>
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      </div>
    );
  }

  const d = data!;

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
          <h1 className="text-xl font-semibold text-slate-900">Balance Sheet</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Assets, liabilities, and equity from journal entries
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <form onSubmit={handleApply} className="flex flex-wrap items-end gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">As of</label>
            <input
              type="date"
              value={asOf}
              onChange={(e) => setAsOf(e.target.value)}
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

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <tbody>
            {/* ASSETS */}
            <tr className="bg-slate-50">
              <td className="px-4 py-3 font-semibold text-slate-900">ASSETS</td>
              <td className="px-4 py-3 text-right font-semibold text-slate-900 w-44">Amount</td>
            </tr>
            {d.assetItems.map((item) => (
              <tr key={item.code} className="border-b border-slate-100">
                <td className="px-4 py-2.5 pl-8">
                  <span className="font-mono text-slate-700">{item.code}</span>
                  <span className="text-slate-600 ml-2">{item.name}</span>
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums text-slate-800">
                  {formatCurrency(item.balance)}
                </td>
              </tr>
            ))}
            <tr className="border-b-2 border-slate-200 bg-slate-50/50">
              <td className="px-4 py-3 pl-8 font-semibold text-slate-900">Total Assets</td>
              <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                {formatCurrency(d.totalAssets)}
              </td>
            </tr>

            {/* LIABILITIES */}
            <tr className="bg-slate-50">
              <td className="px-4 py-3 font-semibold text-slate-900">LIABILITIES</td>
              <td className="px-4 py-3 text-right font-semibold text-slate-900 w-44">Amount</td>
            </tr>
            {d.liabilityItems.map((item) => (
              <tr key={item.code} className="border-b border-slate-100">
                <td className="px-4 py-2.5 pl-8">
                  <span className="font-mono text-slate-700">{item.code}</span>
                  <span className="text-slate-600 ml-2">{item.name}</span>
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums text-slate-800">
                  {formatCurrency(item.balance)}
                </td>
              </tr>
            ))}
            <tr className="border-b-2 border-slate-200 bg-slate-50/50">
              <td className="px-4 py-3 pl-8 font-semibold text-slate-900">Total Liabilities</td>
              <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                {formatCurrency(d.totalLiabilities)}
              </td>
            </tr>

            {/* EQUITY */}
            <tr className="bg-slate-50">
              <td className="px-4 py-3 font-semibold text-slate-900">EQUITY</td>
              <td className="px-4 py-3 text-right font-semibold text-slate-900 w-44">Amount</td>
            </tr>
            {d.equityItems.map((item) => (
              <tr key={item.code} className="border-b border-slate-100">
                <td className="px-4 py-2.5 pl-8">
                  <span className="font-mono text-slate-700">{item.code}</span>
                  <span className="text-slate-600 ml-2">{item.name}</span>
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums text-slate-800">
                  {formatCurrency(item.balance)}
                </td>
              </tr>
            ))}
            <tr className="border-b border-slate-100">
              <td className="px-4 py-2.5 pl-8 text-slate-700">Net Profit</td>
              <td className="px-4 py-2.5 text-right tabular-nums text-slate-800">
                {formatCurrency(d.netProfit)}
              </td>
            </tr>
            <tr className="border-b-2 border-slate-200 bg-slate-50/50">
              <td className="px-4 py-3 pl-8 font-semibold text-slate-900">Total Equity</td>
              <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                {formatCurrency(d.totalEquity)}
              </td>
            </tr>

            {/* Total Liabilities + Equity */}
            <tr className="bg-slate-100">
              <td className="px-4 py-3 font-semibold text-slate-900">
                Total Liabilities & Equity
              </td>
              <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                {formatCurrency(d.totalLiabilitiesAndEquity)}
              </td>
            </tr>

            {Math.abs(d.difference) > 0.01 && (
              <tr className="bg-amber-50">
                <td className="px-4 py-2 text-amber-800 text-xs">Difference (Assets − L&E)</td>
                <td className="px-4 py-2 text-right tabular-nums text-amber-800 text-xs">
                  {formatCurrency(d.difference)}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 text-sm text-slate-600">
        <strong>Accounting equation:</strong> Assets = Liabilities + Equity
        <br />
        <span className="text-slate-500">
          {formatCurrency(d.totalAssets)} = {formatCurrency(d.totalLiabilities)} +{" "}
          {formatCurrency(d.totalEquity)}
          {Math.abs(d.difference) <= 0.01 ? (
            <span className="text-emerald-600 ml-2">✓ Balanced</span>
          ) : (
            <span className="text-amber-600 ml-2">(diff: {formatCurrency(d.difference)})</span>
          )}
        </span>
      </div>

      {d.asOf && (
        <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 text-sm text-slate-600">
          As of: {d.asOf}
        </div>
      )}
    </div>
  );
}
