"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type ImeiProfitRow = {
  imei: string;
  product: string;
  purchasePrice: number;
  salePrice: number;
  profit: number;
  customer: string;
  date: string | null;
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDate(s: string | null): string {
  if (!s) return "—";
  try {
    return new Date(s).toLocaleDateString("en-CA", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "—";
  }
}

export default function ImeiProfitReportPage() {
  const [rows, setRows] = useState<ImeiProfitRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const fetchReport = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    fetch(`/api/reports/imei-profit?${params}`, { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setRows(Array.isArray(data) ? data : []))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [from, to]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const totalProfit = rows.reduce((s, r) => s + r.profit, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/reports" className="text-slate-500 hover:text-slate-700">
            ← Reports
          </Link>
          <h2 className="text-lg font-semibold text-slate-900">IMEI Profit Report</h2>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200"
          />
          <span className="text-slate-500">to</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200"
          />
          <button
            type="button"
            onClick={fetchReport}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800"
          >
            Apply
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-4 py-3 font-medium text-slate-600">IMEI</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Product</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Purchase Price</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Sale Price</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Profit</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Customer</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                  Loading…
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                  No sold phones in this period.
                </td>
              </tr>
            ) : (
              rows.map((r, i) => (
                <tr key={`${r.imei}-${i}`} className="border-b border-slate-100 hover:bg-slate-50/50">
                  <td className="px-4 py-3 font-mono text-slate-800">{r.imei}</td>
                  <td className="px-4 py-3 text-slate-800">{r.product}</td>
                  <td className="px-4 py-3 text-right text-slate-600">
                    {formatCurrency(r.purchasePrice)}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-800">
                    {formatCurrency(r.salePrice)}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-emerald-600">
                    {formatCurrency(r.profit)}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{r.customer}</td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(r.date)}</td>
                </tr>
              ))
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr className="bg-slate-50 border-t-2 border-slate-200 font-semibold">
                <td className="px-4 py-3" colSpan={4}>
                  Total Profit
                </td>
                <td className="px-4 py-3 text-right text-emerald-600">
                  {formatCurrency(totalProfit)}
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
