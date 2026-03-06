"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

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
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

export default function DailyClosingPage() {
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/reports/daily-closing?date=${encodeURIComponent(date)}`)
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [date]);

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
          <h2 className="text-lg font-semibold text-slate-900">Daily Closing Report</h2>
          <p className="text-sm text-slate-500 mt-1">
            Sales, collections, and cash summary for the day
          </p>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-800"
          />
        </div>
      </div>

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
