"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type Sale = {
  id: number;
  invoiceNo: string;
  date: string;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  customer: { id: number; name: string };
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

function formatDate(s: string): string {
  try {
    return new Date(s).toLocaleDateString("en-CA", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return s;
  }
}

export default function SalesPage() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/sales", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setSales(Array.isArray(data) ? data : []))
      .catch(() => setSales([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold text-slate-900">Sales</h2>
        <Link
          href="/sales/new"
          className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800"
        >
          + New Sale
        </Link>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-4 py-3 font-medium text-slate-600">Invoice No</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Customer</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Date</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Total</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Paid</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Due</th>
              <th className="w-20" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                  Loading…
                </td>
              </tr>
            ) : sales.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                  No sales yet.{" "}
                  <Link href="/sales/new" className="text-slate-700 font-medium hover:underline">
                    Create one
                  </Link>
                </td>
              </tr>
            ) : (
              sales.map((s) => (
                <tr key={s.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                  <td className="px-4 py-3 text-slate-800 font-medium">{s.invoiceNo}</td>
                  <td className="px-4 py-3 text-slate-600">{s.customer?.name ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(s.date)}</td>
                  <td className="px-4 py-3 text-right text-slate-800">{formatCurrency(s.totalAmount)}</td>
                  <td className="px-4 py-3 text-right text-slate-600">{formatCurrency(s.paidAmount)}</td>
                  <td className="px-4 py-3 text-right text-amber-700 font-medium">{formatCurrency(s.dueAmount)}</td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/sales/${s.id}`}
                      className="text-sm font-medium text-slate-700 hover:text-slate-900"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
