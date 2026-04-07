"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type ReportRow = {
  staffId: number;
  staffName: string;
  totalSales: number;
  phonesSold: number;
  profitGenerated: number;
  commissionEarned: number;
};

function formatCurrency(n: number): string {
  return new Intl.NumberFormat("en", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);
}

export default function MonthlyReportPage() {
  const [data, setData] = useState<{ report: ReportRow[]; month: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const [month, setMonth] = useState(defaultMonth);

  useEffect(() => {
    const params = new URLSearchParams({ month });
    setLoading(true);
    fetch(`/api/staff/performance/monthly-report?${params}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Forbidden"))))
      .then(setData)
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load");
        setData(null);
      })
      .finally(() => setLoading(false));
  }, [month]);

  const report = data?.report ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/staff" className="text-sm text-slate-500 hover:text-slate-700 mb-1 inline-block">
            ← Staff
          </Link>
          <h1 className="text-xl font-semibold text-slate-900">Monthly Performance Report</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Staff Name, Total Sales, Phones Sold, Profit Generated, Commission Earned
          </p>
        </div>
        <input
          type="month"
          className="px-3 py-2 text-sm rounded-lg border border-slate-200"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
        />
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading…</div>
        ) : report.length === 0 ? (
          <div className="p-8 text-center text-slate-500">
            No data for this month. Sales are tracked when staff create invoices.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-left px-4 py-3 font-medium text-slate-700">Staff Name</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-700">Total Sales</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-700">Phones Sold</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-700">Profit Generated</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-700">Commission Earned</th>
                </tr>
              </thead>
              <tbody>
                {report.map((r) => (
                  <tr key={r.staffId} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">{r.staffName}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(r.totalSales)}</td>
                    <td className="px-4 py-3 text-right">{r.phonesSold}</td>
                    <td className="px-4 py-3 text-right font-medium text-emerald-600">
                      {formatCurrency(r.profitGenerated)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {r.commissionEarned > 0 ? formatCurrency(r.commissionEarned) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {data?.month && (
        <p className="text-xs text-slate-500">Report for {data.month}</p>
      )}
    </div>
  );
}
