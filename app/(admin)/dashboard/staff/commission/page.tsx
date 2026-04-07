"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type CommissionRow = {
  id: number;
  invoiceNo: string;
  profit: number;
  percent: number;
  amount: number;
  createdAt: string;
  staff: { id: number; name: string | null; username: string };
  sale: { id: number; invoiceNo: string; date: string };
};

export default function DashboardStaffCommissionPage() {
  const [rows, setRows] = useState<CommissionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchCommissions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/staff/commission", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setRows(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCommissions();
  }, [fetchCommissions]);

  const formatDate = (s: string) => {
    try {
      return new Date(s).toLocaleDateString("en-CA", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch {
      return s;
    }
  };

  const formatCurrency = (n: number) =>
    new Intl.NumberFormat("en-PK", { style: "decimal", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n);

  const totalAmount = rows.reduce((s, r) => s + r.amount, 0);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard" className="text-sm text-slate-500 hover:text-slate-700 mb-1 inline-block">
          ← Dashboard
        </Link>
        <h1 className="text-xl font-bold text-slate-900">Staff Commission</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Profit-based commission per sale. Owner sets commission % in Staff → Edit staff. Owner sees all; staff see their own.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {rows.length > 0 && (
        <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 text-sm">
          <span className="text-slate-600">Total commission (this list): </span>
          <span className="font-semibold text-slate-900">{formatCurrency(totalAmount)}</span>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 font-medium text-slate-600">Staff Name</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Invoice</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Profit</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Commission %</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Commission</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Date</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Loading…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No commission records yet. Commission is created when staff with a commission % set create a sale.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {r.staff.name || r.staff.username}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{r.invoiceNo}</td>
                    <td className="px-4 py-3 text-right text-slate-700">{formatCurrency(r.profit)}</td>
                    <td className="px-4 py-3 text-right text-slate-700">{r.percent}%</td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900">{formatCurrency(r.amount)}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(r.sale.date)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
