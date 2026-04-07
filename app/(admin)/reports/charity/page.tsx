"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

const CATEGORIES = ["Sadaqah", "Zakat", "Donation", "Community Help", "Masjid Donation"];

type CharityTransaction = {
  id: number;
  amount: number;
  date: string;
  category: string;
  notes: string | null;
};

type Summary = {
  totalZakatPaid: number;
  totalCharityGiven: number;
  charityThisMonth: number;
  charityThisYear: number;
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

export default function CharityReportPage() {
  const [transactions, setTransactions] = useState<CharityTransaction[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterCategory, setFilterCategory] = useState<string>("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterCategory) params.set("category", filterCategory);
      const [txRes, sumRes] = await Promise.all([
        fetch(`/api/islamic-finance/charity?${params}`, { credentials: "include" }),
        fetch("/api/islamic-finance/charity/summary", { credentials: "include" }),
      ]);
      const txData = txRes.ok ? await txRes.json() : [];
      setTransactions(Array.isArray(txData) ? txData : []);
      const sumData = sumRes.ok ? await sumRes.json() : {};
      setSummary(sumData);
    } catch {
      setTransactions([]);
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }, [filterCategory]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const totalByCategory = transactions.reduce((acc, t) => {
    acc[t.category] = (acc[t.category] ?? 0) + t.amount;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-xl font-semibold text-slate-900">Charity Report</h1>
        <Link href="/accounting/charity" className="text-sm font-medium text-slate-600 hover:text-slate-900">Charity / Sadaqah →</Link>
      </div>

      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Total Zakat Paid</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrency(summary.totalZakatPaid)} PKR</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Total Charity Given</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrency(summary.totalCharityGiven)} PKR</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Charity This Month</p>
            <p className="text-2xl font-bold text-emerald-700 mt-1">{formatCurrency(summary.charityThisMonth)} PKR</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Charity This Year</p>
            <p className="text-2xl font-bold text-emerald-700 mt-1">{formatCurrency(summary.charityThisYear)} PKR</p>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <span className="text-slate-600">Filter:</span>
            <select
              className="px-3 py-1.5 rounded border border-slate-200 text-sm"
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
            >
              <option value="">All</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading…</div>
        ) : transactions.length === 0 ? (
          <div className="p-8 text-center text-slate-500">No charity transactions.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-left px-4 py-3 font-medium text-slate-700">Date</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-700">Category</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-700">Amount</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-700">Notes</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((t) => (
                  <tr key={t.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3">{t.date?.slice(0, 10)}</td>
                    <td className="px-4 py-3">{t.category}</td>
                    <td className="px-4 py-3 text-right font-medium">{formatCurrency(t.amount)} PKR</td>
                    <td className="px-4 py-3 text-slate-600">{t.notes || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {Object.keys(totalByCategory).length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="font-semibold text-slate-900 mb-4">By Category</h3>
          <div className="space-y-2">
            {Object.entries(totalByCategory).map(([cat, amt]) => (
              <div key={cat} className="flex justify-between text-sm">
                <span className="text-slate-600">{cat}</span>
                <span className="font-medium">{formatCurrency(amt)} PKR</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
