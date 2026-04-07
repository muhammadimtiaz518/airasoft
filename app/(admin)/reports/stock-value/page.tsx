"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";

function formatCurrency(n: number): string {
  return Number.isFinite(n) ? n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "0.00";
}

type Row = { product: string; stockQuantity: number; costPrice: number; totalValue: number };

export default function StockValueReportPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [totalValue, setTotalValue] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch("/api/reports/stock-value", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        setRows(d.rows ?? []);
        setTotalValue(d.totalInventoryValue ?? 0);
      })
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.toLowerCase();
    return rows.filter((r) => r.product.toLowerCase().includes(q));
  }, [rows, search]);

  const exportCSV = () => {
    const headers = ["Product", "Stock Quantity", "Cost Price", "Total Value"];
    const lines = filtered.map((r) => [r.product, r.stockQuantity, r.costPrice, r.totalValue].join(","));
    const csv = [headers.join(","), ...lines, `,,Total,${totalValue}`].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "stock-value.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/reports" className="text-sm text-slate-500 hover:text-slate-700">← Reports</Link>
          <h1 className="text-xl font-semibold text-slate-900 mt-1">Stock Value Report</h1>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={exportCSV} className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 hover:bg-slate-50">Export CSV</button>
          <button type="button" onClick={() => window.print()} className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 hover:bg-slate-50">Print</button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-sm font-medium text-slate-500">Total Inventory Value</p>
        <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrency(totalValue)}</p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <input type="search" placeholder="Search product..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full max-w-xs px-3 py-1.5 text-sm rounded-lg border border-slate-200 mb-4" />
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-slate-500">No stock found</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="text-left px-4 py-2.5 font-medium text-slate-600">Product</th>
                  <th className="text-right px-4 py-2.5 font-medium text-slate-600">Stock Quantity</th>
                  <th className="text-right px-4 py-2.5 font-medium text-slate-600">Cost Price</th>
                  <th className="text-right px-4 py-2.5 font-medium text-slate-600">Total Value</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r, i) => (
                  <tr key={i} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-2">{r.product}</td>
                    <td className="px-4 py-2 text-right">{r.stockQuantity}</td>
                    <td className="px-4 py-2 text-right">{formatCurrency(r.costPrice)}</td>
                    <td className="px-4 py-2 text-right font-medium">{formatCurrency(r.totalValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
