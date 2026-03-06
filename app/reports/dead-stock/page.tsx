"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";

type Row = {
  model: string;
  stock: number;
  lastSaleDate: string | null;
  daysUnsold: number | string;
};

export default function DeadStockReportPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch("/api/reports/dead-stock", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setRows(d.rows ?? []))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.toLowerCase();
    return rows.filter((r) => r.model.toLowerCase().includes(q));
  }, [rows, search]);

  const exportCSV = () => {
    const headers = ["Model", "Stock", "Last Sale Date", "Days Unsold"];
    const lines = filtered.map((r) =>
      [r.model, r.stock, r.lastSaleDate ?? "", r.daysUnsold].join(",")
    );
    const csv = [headers.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dead-stock-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const printReport = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    const rowsHtml = filtered
      .map(
        (r) =>
          `<tr><td>${r.model}</td><td>${r.stock}</td><td>${r.lastSaleDate ?? "—"}</td><td>${r.daysUnsold}</td></tr>`
      )
      .join("");
    printWindow.document.write(`
      <!DOCTYPE html><html><head><title>Dead Stock Report</title></head><body>
      <h2>Dead Stock Report</h2>
      <p>Products not sold in last 30 days</p>
      <table border="1" cellpadding="8" style="border-collapse:collapse;width:100%">
      <tr><th>Model</th><th>Stock</th><th>Last Sale Date</th><th>Days Unsold</th></tr>${rowsHtml}</table>
      </body></html>
    `);
    printWindow.document.close();
    printWindow.print();
    printWindow.close();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/reports" className="text-sm text-slate-500 hover:text-slate-700">
            ← Reports
          </Link>
          <h1 className="text-xl font-semibold text-slate-900 mt-1">Dead Stock Report</h1>
          <p className="text-sm text-slate-500 mt-0.5">Products not sold in last 30 days</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={exportCSV}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 hover:bg-slate-50"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={printReport}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 hover:bg-slate-50"
          >
            Print
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <input
          type="search"
          placeholder="Search model..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full max-w-xs px-3 py-1.5 text-sm rounded-lg border border-slate-200 mb-4"
        />
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-slate-500">No dead stock found</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="text-left px-4 py-2.5 font-medium text-slate-600">Model</th>
                  <th className="text-right px-4 py-2.5 font-medium text-slate-600">Stock</th>
                  <th className="text-left px-4 py-2.5 font-medium text-slate-600">Last Sale Date</th>
                  <th className="text-right px-4 py-2.5 font-medium text-slate-600">Days Unsold</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r, i) => (
                  <tr key={i} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-2">{r.model}</td>
                    <td className="px-4 py-2 text-right">{r.stock}</td>
                    <td className="px-4 py-2">{r.lastSaleDate ?? "—"}</td>
                    <td className="px-4 py-2 text-right text-amber-600 font-medium">
                      {r.daysUnsold}
                    </td>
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
