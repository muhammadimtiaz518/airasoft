"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type SavedReport = {
  id: number;
  closingDate: string;
  openingCash: number;
  totalSales: number;
  totalPurchases: number;
  totalExpenses: number;
  closingCash: number;
  actualCashInDrawer?: number | null;
  cashDifference?: number | null;
  dayNote?: string | null;
};

type Summary = {
  totalSales: number;
  cashSales: number;
  bankSales: number;
  creditSales: number;
  totalPaymentsReceived: number;
  cashCollected: number;
  bankCollected: number;
  totalReturns: number;
  openingCash: number;
  expenses: number;
  customerPayments: number;
  closingCash: number;
};

type ReportData = {
  date: string;
  summary: Summary;
  salesCount: number;
  returnsCount: number;
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

export default function DailyClosingPage() {
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [savedReports, setSavedReports] = useState<SavedReport[]>([]);
  const [savedLoading, setSavedLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/reports/daily-closing?date=${encodeURIComponent(date)}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [date]);

  useEffect(() => {
    setSavedLoading(true);
    fetch("/api/daily-closing/reports", { credentials: "include" })
      .then((r) => r.json())
      .then((list) => setSavedReports(Array.isArray(list) ? list : []))
      .catch(() => setSavedReports([]))
      .finally(() => setSavedLoading(false));
  }, []);

  const s = data?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-start gap-4">
        <div>
          <Link
            href="/reports"
            className="text-sm font-medium text-slate-500 hover:text-slate-700 mb-1 inline-block"
          >
            ← Reports
          </Link>
          <h2 className="text-lg font-semibold text-slate-900">Daily Closing Reports</h2>
          <p className="text-sm text-slate-500 mt-1">
            View saved daily summaries and run report for any date
          </p>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">View report for date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-800"
          />
        </div>
      </div>

      {savedReports.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="font-semibold text-slate-800 mb-3">Saved Daily Closings</h3>
          {savedLoading ? (
            <p className="text-sm text-slate-500">Loading…</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-600">
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4 text-right">Total Sales</th>
                    <th className="py-2 pr-4 text-right">Total Purchases</th>
                    <th className="py-2 pr-4 text-right">Total Expenses</th>
                    <th className="py-2 pr-4 text-right">Expected Cash</th>
                    <th className="py-2 pr-4 text-right">Actual Cash</th>
                    <th className="py-2 pr-4 text-right">Difference</th>
                    <th className="py-2 pr-4 max-w-[120px]">Day Note</th>
                  </tr>
                </thead>
                <tbody>
                  {savedReports.map((r) => {
                    const diff = r.cashDifference;
                    const diffClass = diff == null ? "" : diff === 0 ? "text-emerald-700" : diff > 0 ? "text-amber-700" : "text-rose-700";
                    return (
                      <tr
                        key={r.id}
                        className="border-b border-slate-100 hover:bg-slate-50 cursor-pointer"
                        onClick={() => setDate(r.closingDate.split("T")[0])}
                      >
                        <td className="py-2 pr-4 font-medium">
                          {new Date(r.closingDate).toLocaleDateString("en-CA", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })}
                        </td>
                        <td className="py-2 pr-4 text-right">{formatCurrency(r.totalSales)}</td>
                        <td className="py-2 pr-4 text-right">{formatCurrency(r.totalPurchases)}</td>
                        <td className="py-2 pr-4 text-right">{formatCurrency(r.totalExpenses)}</td>
                        <td className="py-2 pr-4 text-right font-medium">{formatCurrency(r.closingCash)}</td>
                        <td className="py-2 pr-4 text-right">
                          {r.actualCashInDrawer != null ? formatCurrency(r.actualCashInDrawer) : "—"}
                        </td>
                        <td className={`py-2 pr-4 text-right font-semibold ${diffClass}`}>
                          {diff != null ? (diff === 0 ? "Match" : `${diff > 0 ? "+" : ""}${formatCurrency(diff)}`) : "—"}
                        </td>
                        <td className="py-2 pr-4 max-w-[120px] truncate text-slate-500" title={r.dayNote ?? undefined}>
                          {r.dayNote ? r.dayNote : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-slate-500">Loading…</div>
      ) : !data ? (
        <div className="py-12 text-center text-slate-500">Failed to load report.</div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
                Total Sales
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {formatCurrency(s?.totalSales ?? 0)}
              </p>
              <p className="text-xs text-slate-500 mt-1">{data.salesCount} invoices</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
                Cash Collected
              </p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">
                {formatCurrency(s?.cashCollected ?? 0)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
                Bank Collected
              </p>
              <p className="text-2xl font-bold text-blue-700 mt-1">
                {formatCurrency(s?.bankCollected ?? 0)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">
                Credit Sales
              </p>
              <p className="text-2xl font-bold text-amber-700 mt-1">
                {formatCurrency(s?.creditSales ?? 0)}
              </p>
            </div>
            <div className="rounded-xl border-2 border-slate-800 bg-slate-50 p-5 shadow-sm">
              <p className="text-xs font-medium text-slate-600 uppercase tracking-wide">
                Closing Cash
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {formatCurrency(s?.closingCash ?? 0)}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="font-semibold text-slate-800 mb-4">Cash Reconciliation</h3>
            <div className="space-y-2 text-sm font-mono">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">Opening Cash</span>
                <span className="font-medium text-slate-800">
                  {formatCurrency(s?.openingCash ?? 0)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">+ Cash Sales</span>
                <span className="font-medium text-emerald-700">
                  + {formatCurrency(s?.cashCollected ?? 0)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">+ Customer Payments</span>
                <span className="font-medium text-slate-800">
                  + {formatCurrency(s?.customerPayments ?? 0)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">− Expenses</span>
                <span className="font-medium text-rose-600">
                  − {formatCurrency(s?.expenses ?? 0)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">− Returns</span>
                <span className="font-medium text-rose-600">
                  − {formatCurrency(s?.totalReturns ?? 0)}
                </span>
              </div>
              <div className="flex justify-between py-3 border-t-2 border-slate-200 font-bold">
                <span className="text-slate-900">= Closing Cash</span>
                <span className="text-slate-900">
                  {formatCurrency(s?.closingCash ?? 0)}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Total Payments Received</p>
              <p className="text-lg font-semibold text-slate-800">
                {formatCurrency(s?.totalPaymentsReceived ?? 0)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Total Returns</p>
              <p className="text-lg font-semibold text-rose-700">
                {formatCurrency(s?.totalReturns ?? 0)}
              </p>
              <p className="text-xs text-slate-500">{data.returnsCount} returns</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Net Cash (Sales − Returns)</p>
              <p className="text-lg font-semibold text-slate-800">
                {formatCurrency((s?.cashCollected ?? 0) + (s?.bankCollected ?? 0) - (s?.totalReturns ?? 0))}
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
