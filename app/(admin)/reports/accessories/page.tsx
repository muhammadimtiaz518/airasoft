"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

export default function AccessoryReportPage() {
  const [data, setData] = useState<{
    totalAccessoryRevenue: number;
    totalAccessoryQuantity: number;
    topSelling: { name: string; revenue: number; quantity: number }[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const res = await fetch(`/api/reports/accessories?${params}`, { credentials: "include" });
      const d = res.ok ? await res.json() : null;
      setData(d);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-xl font-semibold text-slate-900">Accessory Sales Report</h1>
        <Link href="/sales/pos" className="text-sm font-medium text-slate-600 hover:text-slate-900">
          POS →
        </Link>
      </div>

      <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-2 text-sm">
          <span className="text-slate-600">From</span>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="px-3 py-1.5 rounded border border-slate-200 text-sm"
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-slate-600">To</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="px-3 py-1.5 rounded border border-slate-200 text-sm"
          />
        </label>
      </div>

      {loading ? (
        <div className="p-8 text-center text-slate-500">Loading…</div>
      ) : data ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Accessory Revenue</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrency(data.totalAccessoryRevenue)} PKR</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Units Sold</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{data.totalAccessoryQuantity}</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <h3 className="font-semibold text-slate-900 p-4 border-b border-slate-200">Top Selling Accessories</h3>
            {data.topSelling.length === 0 ? (
              <div className="p-8 text-center text-slate-500">No accessory sales in this period</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="text-left px-4 py-3 font-medium text-slate-700">Product</th>
                      <th className="text-right px-4 py-3 font-medium text-slate-700">Quantity</th>
                      <th className="text-right px-4 py-3 font-medium text-slate-700">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.topSelling.map((row, i) => (
                      <tr key={i} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="px-4 py-3 font-medium text-slate-800">{row.name}</td>
                        <td className="px-4 py-3 text-right text-slate-600">{row.quantity}</td>
                        <td className="px-4 py-3 text-right font-medium">{formatCurrency(row.revenue)} PKR</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="p-8 text-center text-slate-500">Failed to load report</div>
      )}
    </div>
  );
}
