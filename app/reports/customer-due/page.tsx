"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";

function formatCurrency(n: number): string {
  return Number.isFinite(n) ? n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "0.00";
}

export default function CustomerDueReportPage() {
  const [rows, setRows] = useState<{ id: number; customer: string; balance: number; phone: string | null; lastPaymentDate: string | null }[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetch("/api/reports/customer-due", { credentials: "include" })
      .then((r) => {
        if (!r.ok) throw new Error("Failed");
        return r.json();
      })
      .then((d) => setRows(Array.isArray(d) ? d : []))
      .catch(() => {
        setRows([]);
        setError("Khata access required. Owner or Manager only.");
      })
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.toLowerCase();
    return rows.filter((r) => r.customer.toLowerCase().includes(q) || (r.phone ?? "").toLowerCase().includes(q));
  }, [rows, search]);

  const exportCSV = () => {
    const headers = ["Customer", "Balance", "Phone", "Last Payment Date"];
    const lines = filtered.map((r) => [r.customer, r.balance, r.phone ?? "", r.lastPaymentDate ?? ""].join(","));
    const csv = [headers.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `customer-due-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/reports" className="text-sm text-slate-500 hover:text-slate-700">← Reports</Link>
          <h1 className="text-xl font-semibold text-slate-900 mt-1">Customer Due Report</h1>
          <p className="text-sm text-slate-500 mt-0.5">Khata balances — customers who owe the shop</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={exportCSV} className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 hover:bg-slate-50">Export CSV</button>
          <button type="button" onClick={() => window.print()} className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 hover:bg-slate-50">Print</button>
        </div>
      </div>

      {error && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-800">{error}</div>}

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <input type="search" placeholder="Search customer, phone..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full max-w-xs px-3 py-1.5 text-sm rounded-lg border border-slate-200 mb-4" />
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-slate-500">No customers with due balance</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="text-left px-4 py-2.5 font-medium text-slate-600">Customer</th>
                  <th className="text-right px-4 py-2.5 font-medium text-slate-600">Balance</th>
                  <th className="text-left px-4 py-2.5 font-medium text-slate-600">Last Payment Date</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-2"><div>{r.customer}</div>{r.phone && <div className="text-xs text-slate-500">{r.phone}</div>}</td>
                    <td className="px-4 py-2 text-right font-medium text-rose-600">{formatCurrency(r.balance)}</td>
                    <td className="px-4 py-2">{r.lastPaymentDate ?? "—"}</td>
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
