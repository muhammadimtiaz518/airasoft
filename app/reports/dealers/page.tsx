"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type SalesRow = {
  dealerId: number;
  dealerName: string;
  shopName: string | null;
  phonesSold: number;
  totalRevenue: number;
  profit: number;
};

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

type Tab = "sales" | "outstanding" | "profit";

export default function DealerReportsPage() {
  const [tab, setTab] = useState<Tab>("sales");
  const [salesRows, setSalesRows] = useState<SalesRow[]>([]);
  const [outstandingRows, setOutstandingRows] = useState<OutstandingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    setLoading(true);
    if (tab === "sales" || tab === "profit") {
      fetch("/api/reports/dealer-sales?" + new URLSearchParams({ from, to }).toString(), {
        credentials: "include",
      })
        .then((r) => r.json())
        .then((data) => setSalesRows(Array.isArray(data) ? data : []))
        .catch(() => setSalesRows([]))
        .finally(() => setLoading(false));
    } else {
      fetch("/api/reports/dealer-outstanding", { credentials: "include" })
        .then((r) => r.json())
        .then((data) => setOutstandingRows(Array.isArray(data) ? data : []))
        .catch(() => setOutstandingRows([]))
        .finally(() => setLoading(false));
    }
  }, [tab]);

  useEffect(() => {
    if (tab === "sales" || tab === "profit") {
      setLoading(true);
      fetch("/api/reports/dealer-sales?" + new URLSearchParams({ from, to }).toString(), {
        credentials: "include",
      })
        .then((r) => r.json())
        .then((data) => setSalesRows(Array.isArray(data) ? data : []))
        .catch(() => setSalesRows([]))
        .finally(() => setLoading(false));
    }
  }, [from, to, tab]);

  const totalPhones = salesRows.reduce((s, r) => s + r.phonesSold, 0);
  const totalRevenue = salesRows.reduce((s, r) => s + r.totalRevenue, 0);
  const totalProfit = salesRows.reduce((s, r) => s + r.profit, 0);
  const totalOutstanding = outstandingRows.reduce((s, r) => s + r.outstandingBalance, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/reports" className="text-slate-500 hover:text-slate-700">
            ← Reports
          </Link>
          <h2 className="text-lg font-semibold text-slate-900">Dealer Reports</h2>
        </div>
        <div className="flex items-center gap-2">
          {tab !== "outstanding" && (
            <>
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
              <span className="text-slate-500">to</span>
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
            </>
          )}
          <div className="flex rounded-lg border border-slate-200 overflow-hidden">
            {(["sales", "outstanding", "profit"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`px-4 py-2 text-sm font-medium ${
                  tab === t ? "bg-slate-900 text-white" : "bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {t === "sales" ? "Sales" : t === "outstanding" ? "Outstanding" : "Profit"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {(tab === "sales" || tab === "profit") && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 font-medium text-slate-600">Dealer Name</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Shop Name</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Phones Sold</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Total Revenue</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Profit</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                    Loading…
                  </td>
                </tr>
              ) : salesRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                    No dealer sales in this period.
                  </td>
                </tr>
              ) : (
                salesRows.map((r) => (
                  <tr key={r.dealerId} className="border-b border-slate-100 hover:bg-slate-50/50">
                    <td className="px-4 py-3 font-medium text-slate-800">{r.dealerName}</td>
                    <td className="px-4 py-3 text-slate-600">{r.shopName ?? "—"}</td>
                    <td className="px-4 py-3 text-right">{r.phonesSold}</td>
                    <td className="px-4 py-3 text-right font-medium">
                      {formatCurrency(r.totalRevenue)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-emerald-600">
                      {formatCurrency(r.profit)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {salesRows.length > 0 && (
              <tfoot>
                <tr className="bg-slate-50 border-t-2 border-slate-200 font-semibold">
                  <td className="px-4 py-3" colSpan={2}>
                    Total
                  </td>
                  <td className="px-4 py-3 text-right">{totalPhones}</td>
                  <td className="px-4 py-3 text-right">{formatCurrency(totalRevenue)}</td>
                  <td className="px-4 py-3 text-right text-emerald-600">
                    {formatCurrency(totalProfit)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      {tab === "outstanding" && (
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
              ) : outstandingRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    No dealers with outstanding balance.
                  </td>
                </tr>
              ) : (
                outstandingRows.map((r) => (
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
            {outstandingRows.length > 0 && (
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
      )}
    </div>
  );
}
