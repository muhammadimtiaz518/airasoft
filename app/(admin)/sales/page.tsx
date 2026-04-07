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
    <div className="space-y-4 md:space-y-6 w-full max-w-full min-w-0">
      <div className="flex flex-col gap-3 md:flex-row md:justify-between md:items-center">
        <h2 className="text-lg font-semibold text-slate-900">Sales</h2>
        <Link
          href="/sales/new"
          className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 w-full md:w-auto"
        >
          + New Sale
        </Link>
      </div>

      <div className="md:hidden flex flex-col gap-3">
        {loading ? (
          <p className="text-sm text-slate-500 py-8 text-center">Loading…</p>
        ) : sales.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">
            No sales yet.{" "}
            <Link href="/sales/new" className="text-slate-700 font-medium hover:underline">
              Create one
            </Link>
          </p>
        ) : (
          sales.map((s) => (
            <Link
              key={s.id}
              href={`/sales/${s.id}`}
              className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm active:bg-slate-50"
            >
              <div className="flex justify-between gap-2 items-start">
                <span className="font-semibold text-slate-900">{s.invoiceNo}</span>
                <span className="text-xs text-slate-500">{formatDate(s.date)}</span>
              </div>
              <p className="text-sm text-slate-600 mt-1">{s.customer?.name ?? "—"}</p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="text-slate-500 block">Total</span>
                  <span className="font-medium text-slate-800">{formatCurrency(s.totalAmount)}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Paid</span>
                  <span className="text-slate-700">{formatCurrency(s.paidAmount)}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Due</span>
                  <span className="font-medium text-amber-700">{formatCurrency(s.dueAmount)}</span>
                </div>
              </div>
              <span className="mt-3 inline-block text-sm font-medium text-indigo-600">View invoice →</span>
            </Link>
          ))
        )}
      </div>

      <div className="hidden md:block rounded-xl border border-slate-200 bg-white shadow-sm overflow-x-auto">
        <table className="w-full text-sm min-w-[640px]">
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

