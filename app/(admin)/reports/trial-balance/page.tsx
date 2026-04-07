"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type TrialBalanceRow = {
  accountId: number;
  code: string;
  name: string;
  totalDebit: number;
  totalCredit: number;
  balance: number;
};

type TrialBalanceData = {
  rows: TrialBalanceRow[];
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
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

export default function TrialBalancePage() {
  const { from: defaultFrom, to: defaultTo } = getDefaultDates();
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [data, setData] = useState<TrialBalanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ from, to });
      const res = await fetch(`/api/reports/trial-balance?${params}`);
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
          <h1 className="text-xl font-semibold text-slate-900">Trial Balance</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Debits and credits by account from journal entries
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
            <thead>
              <tr className="bg-slate-50 border-b-2 border-slate-200">
                <th className="text-left px-4 py-3 font-medium text-slate-600">Account</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600 w-36">Total Debit</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600 w-36">Total Credit</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600 w-36">Balance</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-slate-500">
                    Loading…
                  </td>
                </tr>
              ) : data && data.rows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-slate-500">
                    No journal entries in this period.
                  </td>
                </tr>
              ) : (
                data?.rows.map((row) => (
                  <tr key={row.accountId} className="border-b border-slate-100 hover:bg-slate-50/50">
                    <td className="px-4 py-3">
                      <span className="font-mono font-medium text-slate-800">{row.code}</span>
                      <span className="text-slate-600 ml-2">{row.name}</span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-800">
                      {row.totalDebit > 0 ? formatCurrency(row.totalDebit) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-800">
                      {row.totalCredit > 0 ? formatCurrency(row.totalCredit) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-medium text-slate-800">
                      {formatCurrency(row.balance)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {data && data.rows.length > 0 && (
              <tfoot>
                <tr className="bg-slate-100 border-t-2 border-slate-200">
                  <td className="px-4 py-3 font-semibold text-slate-900">Total</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                    {formatCurrency(data.totalDebit)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                    {formatCurrency(data.totalCredit)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                    —
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
        {data && data.rows.length > 0 && (
          <div
            className={`px-4 py-3 text-sm ${
              data.isBalanced ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"
            }`}
          >
            {data.isBalanced
              ? "✓ Total Debit = Total Credit"
              : `⚠ Mismatch: Debit ${formatCurrency(data.totalDebit)} ≠ Credit ${formatCurrency(data.totalCredit)}`}
          </div>
        )}
      </div>
    </div>
  );
}
