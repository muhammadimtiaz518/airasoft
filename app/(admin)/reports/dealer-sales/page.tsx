"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type DealerSaleRow = {
  dealerId: number;
  dealerName: string;
  shopName: string | null;
  phonesSold: number;
  totalRevenue: number;
  profit: number;
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

export default function DealerSalesReportPage() {
  const [rows, setRows] = useState<DealerSaleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const fetchReport = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    fetch(`/api/reports/dealer-sales?${params}`, { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setRows(Array.isArray(data) ? data : []))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [from, to]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const totalPhones = rows.reduce((s, r) => s + r.phonesSold, 0);
  const totalRevenue = rows.reduce((s, r) => s + r.totalRevenue, 0);
  const totalProfit = rows.reduce((s, r) => s + r.profit, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            href="/reports"
            className="text-slate-500 hover:text-slate-700"
          >
            ← Reports
          </Link>
          <h2 className="text-lg font-semibold text-slate-900">Dealer Sales</h2>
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
              <th className="text-left px-4 py-3 font-medium text-slate-600">Dealer Name</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Shop Name</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Phones Sold</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Total Revenue</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Profit</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                  Loading…
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                  No dealer sales in this period.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.dealerId} className="border-b border-slate-100 hover:bg-slate-50/50">
                  <td className="px-4 py-3 font-medium text-slate-800">{r.dealerName}</td>
                  <td className="px-4 py-3 text-slate-600">{r.shopName ?? "—"}</td>
                  <td className="px-4 py-3 text-right">{r.phonesSold}</td>
                  <td className="px-4 py-3 text-right font-medium">
                    {formatCurrency(r.totalRevenue)}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-emerald-600">
                    {formatCurrency(r.profit)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr className="bg-slate-50 border-t-2 border-slate-200 font-semibold">
                <td className="px-4 py-3" colSpan={2}>
                  Total
                </td>
                <td className="px-4 py-3 text-right">{totalPhones}</td>
                <td className="px-4 py-3 text-right">{formatCurrency(totalRevenue)}</td>
                <td className="px-4 py-3 text-right text-emerald-600">
                  {formatCurrency(totalProfit)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
