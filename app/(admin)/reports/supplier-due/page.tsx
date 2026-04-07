"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";

function formatCurrency(n: number): string {
  return Number.isFinite(n)
    ? n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "0.00";
}

type Row = {
  supplier: string;
  totalPurchase: number;
  totalPaid: number;
  remainingBalance: number;
};

export default function SupplierDueReportPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch("/api/reports/supplier-due", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setRows(Array.isArray(d) ? d : []))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.toLowerCase();
    return rows.filter((r) => r.supplier.toLowerCase().includes(q));
  }, [rows, search]);

  const exportCSV = () => {
    const headers = ["Supplier", "Total Purchase", "Total Paid", "Remaining Balance"];
    const lines = filtered.map((r) =>
      [r.supplier, r.totalPurchase, r.totalPaid, r.remainingBalance].join(",")
    );
    const csv = [headers.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `supplier-due-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const printReport = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    const rowsHtml = filtered
      .map(
        (r) =>
          `<tr><td>${r.supplier}</td><td>${formatCurrency(r.totalPurchase)}</td><td>${formatCurrency(r.totalPaid)}</td><td>${formatCurrency(r.remainingBalance)}</td></tr>`
      )
      .join("");
    printWindow.document.write(`
      <!DOCTYPE html><html><head><title>Supplier Due Report</title></head><body>
      <h2>Supplier Due Report</h2>
      <table border="1" cellpadding="8" style="border-collapse:collapse;width:100%">
      <tr><th>Supplier</th><th>Total Purchase</th><th>Total Paid</th><th>Remaining Balance</th></tr>${rowsHtml}</table>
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
          <h1 className="text-xl font-semibold text-slate-900 mt-1">Supplier Due Report</h1>
          <p className="text-sm text-slate-500 mt-0.5">Suppliers with remaining balance</p>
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
          placeholder="Search supplier..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full max-w-xs px-3 py-1.5 text-sm rounded-lg border border-slate-200 mb-4"
        />
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-slate-500">No suppliers with due balance</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="text-left px-4 py-2.5 font-medium text-slate-600">Supplier</th>
                  <th className="text-right px-4 py-2.5 font-medium text-slate-600">Total Purchase</th>
                  <th className="text-right px-4 py-2.5 font-medium text-slate-600">Total Paid</th>
                  <th className="text-right px-4 py-2.5 font-medium text-slate-600">Remaining Balance</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r, i) => (
                  <tr key={i} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-2">{r.supplier}</td>
                    <td className="px-4 py-2 text-right">{formatCurrency(r.totalPurchase)}</td>
                    <td className="px-4 py-2 text-right text-emerald-600">
                      {formatCurrency(r.totalPaid)}
                    </td>
                    <td className="px-4 py-2 text-right font-medium text-rose-600">
                      {formatCurrency(r.remainingBalance)}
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
