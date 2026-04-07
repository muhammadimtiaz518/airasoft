"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type OutstandingRow = {
  dealerId: number;
  dealerName: string;
  shopName: string | null;
  phone: string | null;
  totalDebit: number;
  totalCredit: number;
  balance: number;
  outstandingBalance: number;
  creditLimit: number | null;
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function DealerOutstandingReportPage() {
  const [rows, setRows] = useState<OutstandingRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/reports/dealer-outstanding", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setRows(Array.isArray(data) ? data : []))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, []);

  const totalOutstanding = rows.reduce((s, r) => s + r.balance, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/reports" className="text-slate-500 hover:text-slate-700">
            ← Reports
          </Link>
          <h2 className="text-lg font-semibold text-slate-900">Dealer Outstanding</h2>
        </div>
        <Link
          href="/reports/dealers"
          className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 hover:bg-slate-50"
        >
          All Dealer Reports
        </Link>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-4 py-3 font-medium text-slate-600">Dealer Name</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Shop Name</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Phone</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Total Debit</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Total Credit</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Balance</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Credit Limit</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                  Loading…
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                  No dealers with outstanding balance.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.dealerId} className="border-b border-slate-100 hover:bg-slate-50/50">
                  <td className="px-4 py-3 font-medium text-slate-800">
                    <Link href={`/dealers/${r.dealerId}/ledger`} className="hover:underline">
                      {r.dealerName}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{r.shopName ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-600">{r.phone ?? "—"}</td>
                  <td className="px-4 py-3 text-right text-slate-700">{formatCurrency(r.totalDebit)}</td>
                  <td className="px-4 py-3 text-right text-slate-700">{formatCurrency(r.totalCredit)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-amber-600">
                    {formatCurrency(r.balance)}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-600">
                    {r.creditLimit != null ? formatCurrency(r.creditLimit) : "Unlimited"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr className="bg-slate-50 border-t-2 border-slate-200 font-semibold">
                <td className="px-4 py-3" colSpan={5}>
                  Total Outstanding
                </td>
                <td className="px-4 py-3 text-right text-amber-600">
                  {formatCurrency(totalOutstanding)}
                </td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
