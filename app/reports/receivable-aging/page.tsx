"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type Row = {
  id: number;
  customer: string;
  invoiceNo: string;
  date: string;
  dueAmount: number;
  daysOutstanding: number;
  bucket: string;
};

type ReportData = {
  rows: Row[];
  totals: {
    bucketTotals: Record<string, number>;
    grandTotal: number;
  };
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

function formatDate(s: string): string {
  try {
    return new Date(s).toLocaleDateString("en-CA", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return s;
  }
}

export default function ReceivableAgingPage() {
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/reports/receivable-aging")
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/reports"
          className="text-sm font-medium text-slate-500 hover:text-slate-700 mb-1 inline-block"
        >
          ← Reports
        </Link>
        <h2 className="text-lg font-semibold text-slate-900">Receivable Aging Report</h2>
        <p className="text-sm text-slate-500 mt-1">
          Unpaid invoices by aging bucket
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-4 py-3 font-medium text-slate-600">Customer</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Invoice</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Date</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Due</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Days</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Bucket</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                  Loading…
                </td>
              </tr>
            ) : !data?.rows?.length ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                  No outstanding receivables.
                </td>
              </tr>
            ) : (
              data.rows.map((r) => (
                <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                  <td className="px-4 py-3 text-slate-800 font-medium">{r.customer}</td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/sales/${r.id}`}
                      className="text-slate-700 hover:text-slate-900 font-medium"
                    >
                      {r.invoiceNo}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(r.date)}</td>
                  <td className="px-4 py-3 text-right font-medium text-slate-800">
                    {formatCurrency(r.dueAmount)}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-600">{r.daysOutstanding}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                        r.bucket === "0-30 days"
                          ? "bg-emerald-100 text-emerald-800"
                          : r.bucket === "31-60 days"
                            ? "bg-amber-100 text-amber-800"
                            : r.bucket === "61-90 days"
                              ? "bg-orange-100 text-orange-800"
                              : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {r.bucket}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
          {data?.totals && (
            <tfoot className="bg-slate-50 border-t-2 border-slate-200">
              <tr>
                <td colSpan={3} className="px-4 py-3 font-semibold text-slate-700">
                  Bucket Totals
                </td>
                <td className="px-4 py-3 text-right font-medium text-slate-700">
                  {formatCurrency(data.totals.bucketTotals["0-30 days"] ?? 0)}
                </td>
                <td colSpan={2} className="px-4 py-3 text-xs text-slate-500">
                  0-30 days
                </td>
              </tr>
              <tr>
                <td colSpan={3} />
                <td className="px-4 py-2 text-right font-medium text-slate-700">
                  {formatCurrency(data.totals.bucketTotals["31-60 days"] ?? 0)}
                </td>
                <td colSpan={2} className="px-4 py-2 text-xs text-slate-500">
                  31-60 days
                </td>
              </tr>
              <tr>
                <td colSpan={3} />
                <td className="px-4 py-2 text-right font-medium text-slate-700">
                  {formatCurrency(data.totals.bucketTotals["61-90 days"] ?? 0)}
                </td>
                <td colSpan={2} className="px-4 py-2 text-xs text-slate-500">
                  61-90 days
                </td>
              </tr>
              <tr>
                <td colSpan={3} />
                <td className="px-4 py-2 text-right font-medium text-slate-700">
                  {formatCurrency(data.totals.bucketTotals["90+ days"] ?? 0)}
                </td>
                <td colSpan={2} className="px-4 py-2 text-xs text-slate-500">
                  90+ days
                </td>
              </tr>
              <tr className="border-t border-slate-200">
                <td colSpan={3} className="px-4 py-3 font-bold text-slate-900">
                  Grand Total
                </td>
                <td className="px-4 py-3 text-right font-bold text-slate-900">
                  {formatCurrency(data.totals.grandTotal)}
                </td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
