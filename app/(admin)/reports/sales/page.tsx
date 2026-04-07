"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";

function formatCurrency(n: number): string {
  return Number.isFinite(n)
    ? n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "0.00";
}

type Row = {
  id: number;
  date: string;
  invoiceNo: string;
  customerName: string;
  itemsCount: number;
  totalAmount: number;
  profit: number;
};

export default function DailySalesReportPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"today" | "yesterday" | "custom">("today");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filter === "custom" && from && to) {
        params.set("filter", "custom");
        params.set("from", from);
        params.set("to", to);
      } else {
        params.set("filter", filter);
      }
      const res = await fetch(`/api/reports/sales?${params}`, { credentials: "include" });
      const data = await res.json();
      setRows(Array.isArray(data) ? data : []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [filter, from, to]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filtered = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.toLowerCase();
    return rows.filter(
      (r) =>
        r.invoiceNo.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.date.includes(q)
    );
  }, [rows, search]);

  const exportCSV = () => {
    const headers = ["Date", "Invoice Number", "Customer Name", "Items Count", "Total Amount", "Profit"];
    const lines = filtered.map((r) =>
      [r.date, r.invoiceNo, r.customerName, r.itemsCount, r.totalAmount, r.profit].join(",")
    );
    const csv = [headers.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sales-report-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const printReport = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    const rowsHtml = filtered
      .map(
        (r) =>
          `<tr><td>${r.date}</td><td>${r.invoiceNo}</td><td>${r.customerName}</td><td>${r.itemsCount}</td><td>${formatCurrency(r.totalAmount)}</td><td>${formatCurrency(r.profit)}</td></tr>`
      )
      .join("");
    printWindow.document.write(`
      <!DOCTYPE html><html><head><title>Daily Sales Report</title></head><body>
      <h2>Daily Sales Report</h2>
      <p>Filter: ${filter}${filter === "custom" ? ` (${from} to ${to})` : ""}</p>
      <table border="1" cellpadding="8" style="border-collapse:collapse;width:100%">
      <tr><th>Date</th><th>Invoice</th><th>Customer</th><th>Items</th><th>Total</th><th>Profit</th></tr>${rowsHtml}</table>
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
          <h1 className="text-xl font-semibold text-slate-900 mt-1">Daily Sales Report</h1>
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

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap gap-4 items-center">
          <div className="flex gap-2">
            {(["today", "yesterday", "custom"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 text-sm rounded-lg ${
                  filter === f ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {f === "today" ? "Today" : f === "yesterday" ? "Yesterday" : "Custom Range"}
              </button>
            ))}
          </div>
          {filter === "custom" && (
            <div className="flex gap-2 items-center">
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="px-3 py-1.5 text-sm rounded-lg border border-slate-200"
              />
              <span className="text-slate-500">to</span>
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="px-3 py-1.5 text-sm rounded-lg border border-slate-200"
              />
              <button
                type="button"
                onClick={fetchData}
                className="px-3 py-1.5 text-sm rounded-lg bg-slate-900 text-white"
              >
                Apply
              </button>
            </div>
          )}
          <input
            type="search"
            placeholder="Search invoice, customer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 min-w-[200px] px-3 py-1.5 text-sm rounded-lg border border-slate-200"
          />
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200">
          {loading ? (
            <div className="p-8 text-center text-slate-500">Loading…</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-slate-500">No sales found</div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="text-left px-4 py-2.5 font-medium text-slate-600">Date</th>
                  <th className="text-left px-4 py-2.5 font-medium text-slate-600">Invoice Number</th>
                  <th className="text-left px-4 py-2.5 font-medium text-slate-600">Customer Name</th>
                  <th className="text-right px-4 py-2.5 font-medium text-slate-600">Items Count</th>
                  <th className="text-right px-4 py-2.5 font-medium text-slate-600">Total Amount</th>
                  <th className="text-right px-4 py-2.5 font-medium text-slate-600">Profit</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-2">{r.date}</td>
                    <td className="px-4 py-2 font-mono">{r.invoiceNo}</td>
                    <td className="px-4 py-2">{r.customerName}</td>
                    <td className="px-4 py-2 text-right">{r.itemsCount}</td>
                    <td className="px-4 py-2 text-right">{formatCurrency(r.totalAmount)}</td>
                    <td className="px-4 py-2 text-right text-emerald-600 font-medium">
                      {formatCurrency(r.profit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
