"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

function formatCurrency(n: number): string {
  return Number.isFinite(n)
    ? n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "0.00";
}

export default function ProfitReportPage() {
  const [totalSales, setTotalSales] = useState(0);
  const [totalProfit, setTotalProfit] = useState(0);
  const [averageProfit, setAverageProfit] = useState(0);
  const [profitByDay, setProfitByDay] = useState<{ date: string; profit: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const res = await fetch(`/api/reports/profit?${params}`, { credentials: "include" });
      const d = await res.json();
      setTotalSales(d.totalSales ?? 0);
      setTotalProfit(d.totalProfit ?? 0);
      setAverageProfit(d.averageProfit ?? 0);
      setProfitByDay((d.profitByDay ?? []).map((x: { date: string; profit: number }) => ({ date: x.date, profit: x.profit })));
    } catch {
      setTotalSales(0);
      setTotalProfit(0);
      setAverageProfit(0);
      setProfitByDay([]);
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const maxProfit = profitByDay.length ? Math.max(...profitByDay.map((d) => d.profit), 1) : 1;

  const exportCSV = () => {
    const headers = ["Date", "Profit"];
    const lines = profitByDay.map((d) => [d.date, d.profit].join(","));
    const csv = [headers.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "profit-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/reports" className="text-sm text-slate-500 hover:text-slate-700">← Reports</Link>
          <h1 className="text-xl font-semibold text-slate-900 mt-1">Profit Report</h1>
        </div>
        <div className="flex gap-2 items-center">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200" />
          <span className="text-slate-500">to</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200" />
          <button type="button" onClick={fetchData} className="px-3 py-1.5 text-sm rounded-lg bg-slate-900 text-white">Apply</button>
          <button type="button" onClick={exportCSV} className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 hover:bg-slate-50">Export CSV</button>
          <button type="button" onClick={() => window.print()} className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 hover:bg-slate-50">Print</button>
        </div>
      </div>

      {loading ? (
        <div className="p-8 text-center text-slate-500">Loading…</div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <p className="text-sm font-medium text-slate-500">Total Sales</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrency(totalSales)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <p className="text-sm font-medium text-slate-500">Total Profit</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">{formatCurrency(totalProfit)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <p className="text-sm font-medium text-slate-500">Average Profit</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrency(averageProfit)}</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="font-medium text-slate-700 mb-4">Profit by Day</h3>
            <div className="flex items-end gap-1 h-48">
              {profitByDay.slice(-14).map((d) => (
                <div key={d.date} className="flex-1 flex flex-col items-center gap-1" title={`${d.date}: ${formatCurrency(d.profit)}`}>
                  <span className="text-xs text-slate-500 truncate w-full text-center">{d.date.slice(5)}</span>
                  <div className="w-full bg-emerald-500 rounded-t min-h-[4px] transition-all" style={{ height: `${Math.max(4, (d.profit / maxProfit) * 100)}%` }} />
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
