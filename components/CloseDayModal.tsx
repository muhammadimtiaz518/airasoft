"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type Summary = {
  date: string;
  alreadyClosed: boolean;
  sales: {
    posSales: number;
    newPhoneSales: number;
    usedPhoneSales: number;
    accessoriesSales: number;
    totalSales: number;
  };
  purchases: {
    newPhonePurchase: number;
    usedPhonePurchase: number;
    accessoriesPurchase: number;
    totalPurchases: number;
  };
  expenses: {
    totalExpenses: number;
    shopExpenses?: number;
    staffPayments?: number;
    ownerWithdrawals?: number;
    items: { id: number; amount: number; description: string; category: string | null; expenseType: string | null }[];
  };
  cash: { openingCash: number; closingCash: number; expectedCashRemaining?: number };
  salesCount: number;
  topProductsToday?: { variantId: number; name: string; unitsSold: number; totalAmount: number }[];
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

export function CloseDayModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [data, setData] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [actualCash, setActualCash] = useState("");
  const [dayNote, setDayNote] = useState("");

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setError("");
    setActualCash("");
    setDayNote("");
    fetch(`/api/daily-closing/summary?date=${encodeURIComponent(date)}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setData(null);
        else {
          setData(d);
          setActualCash(d.cash?.closingCash != null ? String(d.cash.closingCash) : "");
        }
      })
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [open, date]);

  const expectedCash = data?.cash?.expectedCashRemaining ?? data?.cash?.closingCash ?? 0;
  const actualNum = actualCash.trim() === "" ? null : parseFloat(actualCash);
  const cashDifference = actualNum != null && Number.isFinite(actualNum) ? actualNum - expectedCash : null;

  const handleConfirm = () => {
    if (!data || data.alreadyClosed) return;
    setConfirming(true);
    setError("");
    const payload = {
      date: data.date,
      openingCash: data.cash.openingCash,
      totalSales: data.sales.totalSales,
      totalPurchases: data.purchases.totalPurchases,
      totalExpenses: data.expenses.totalExpenses,
      closingCash: data.cash.closingCash,
      actualCashInDrawer: actualCash.trim() !== "" ? parseFloat(actualCash) : undefined,
      dayNote: dayNote.trim() || undefined,
      salesBreakdown: data.sales,
      purchasesBreakdown: data.purchases,
      expensesBreakdown: {
        shopExpenses: data.expenses.shopExpenses ?? 0,
        staffPayments: data.expenses.staffPayments ?? 0,
        ownerWithdrawals: data.expenses.ownerWithdrawals ?? 0,
      },
    };
    fetch("/api/daily-closing/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    })
      .then((r) => {
        if (!r.ok) return r.json().then((d) => Promise.reject(new Error(d.error || "Failed")));
        onClose();
        window.location.reload();
      })
      .catch((err) => setError(err.message || "Failed to close day"))
      .finally(() => setConfirming(false));
  };

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center p-4 transition-opacity duration-100 ease-out ${
        open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
      }`}
      style={{ visibility: open ? "visible" : "hidden" }}
      aria-hidden={!open}
    >
      <div className="absolute inset-0 bg-black/40" onClick={open ? onClose : undefined} aria-hidden />
      <div className="relative bg-white rounded-xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-slate-200 shrink-0">
          <h2 className="text-lg font-semibold text-slate-900">Daily Closing Summary</h2>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="px-2 py-1.5 text-sm border border-slate-200 rounded-lg"
            />
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
              aria-label="Close"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {loading ? (
            <p className="text-slate-500 py-8 text-center">Loading…</p>
          ) : !data ? (
            <p className="text-slate-500 py-8 text-center">Failed to load summary.</p>
          ) : data.alreadyClosed ? (
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 text-amber-800 text-sm">
              This day is already closed. View saved reports in{" "}
              <Link href="/reports/daily-closing" className="font-medium underline" onClick={onClose}>
                Reports → Daily Closing
              </Link>
              .
            </div>
          ) : (
            <>
              {/* 1. Daily Summary – POS style */}
              <section className="rounded-xl bg-slate-900 text-white p-4 space-y-2">
                <h3 className="text-sm font-semibold text-slate-200 mb-3">Daily Summary</h3>
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-300">Today&apos;s Sales</span>
                    <span className="font-medium">{formatCurrency(data.sales.totalSales)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-300">Shop Expenses</span>
                    <span className="font-medium">− {formatCurrency(data.expenses.shopExpenses ?? 0)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-300">Staff Payments</span>
                    <span className="font-medium">− {formatCurrency(data.expenses.staffPayments ?? 0)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-300">Owner Withdrawals</span>
                    <span className="font-medium">− {formatCurrency(data.expenses.ownerWithdrawals ?? 0)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-600 pt-2 mt-2 font-bold">
                    <span>Expected Cash Remaining</span>
                    <span>{formatCurrency(expectedCash)}</span>
                  </div>
                </div>
              </section>

              {/* 2. Expense Breakdown – totals by type */}
              <section className="rounded-lg border border-slate-200 bg-white p-4">
                <h3 className="text-sm font-semibold text-slate-800 mb-3">Expense Breakdown</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                    <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Shop</p>
                    <p className="font-semibold text-slate-900 mt-0.5">{formatCurrency(data.expenses.shopExpenses ?? 0)}</p>
                  </div>
                  <div className="rounded-lg bg-blue-50 border border-blue-200 p-3">
                    <p className="text-xs font-medium text-blue-600 uppercase tracking-wide">Staff</p>
                    <p className="font-semibold text-blue-900 mt-0.5">{formatCurrency(data.expenses.staffPayments ?? 0)}</p>
                  </div>
                  <div className="rounded-lg bg-violet-50 border border-violet-200 p-3">
                    <p className="text-xs font-medium text-violet-600 uppercase tracking-wide">Owner</p>
                    <p className="font-semibold text-violet-900 mt-0.5">{formatCurrency(data.expenses.ownerWithdrawals ?? 0)}</p>
                  </div>
                </div>
                <div className="flex justify-between border-t border-slate-200 mt-3 pt-2 text-sm font-semibold">
                  <span className="text-slate-700">Total Expenses</span>
                  <span className="text-slate-900">{formatCurrency(data.expenses.totalExpenses)}</span>
                </div>
              </section>

              <section>
                <h3 className="text-sm font-semibold text-slate-700 mb-2">Daily Sales</h3>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-600">POS Sales</span>
                    <span className="font-medium">{formatCurrency(data.sales.posSales)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">New Phone Sales</span>
                    <span className="font-medium">{formatCurrency(data.sales.newPhoneSales)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Used Phone Sales</span>
                    <span className="font-medium">{formatCurrency(data.sales.usedPhoneSales)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Accessories Sales</span>
                    <span className="font-medium">{formatCurrency(data.sales.accessoriesSales)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold">
                    <span>Total Sales</span>
                    <span>{formatCurrency(data.sales.totalSales)}</span>
                  </div>
                </div>
              </section>
              <section>
                <h3 className="text-sm font-semibold text-slate-700 mb-2">Purchases</h3>
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-600">New Phone Purchase</span>
                    <span className="font-medium">{formatCurrency(data.purchases.newPhonePurchase)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Used Phone Purchase</span>
                    <span className="font-medium">{formatCurrency(data.purchases.usedPhonePurchase)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Accessories Purchase</span>
                    <span className="font-medium">{formatCurrency(data.purchases.accessoriesPurchase)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold">
                    <span>Total Purchase</span>
                    <span>{formatCurrency(data.purchases.totalPurchases)}</span>
                  </div>
                </div>
              </section>
              <section>
                <h3 className="text-sm font-semibold text-slate-700 mb-2">Expense line items</h3>
                {data.expenses.items.length === 0 ? (
                  <p className="text-sm text-slate-500">No expenses recorded.</p>
                ) : (
                  <ul className="space-y-1 text-sm max-h-32 overflow-y-auto">
                    {data.expenses.items.map((e) => (
                      <li key={e.id} className="flex justify-between gap-2 py-0.5">
                        <span className="text-slate-600 min-w-0 truncate">
                          {e.description}
                          <span className="text-slate-500">
                            {e.expenseType === "SHOP_EXPENSE" && " (Shop)"}
                            {(e.expenseType === "HOME_WITHDRAWAL" || e.expenseType === "OWNER_WITHDRAWAL") && " (Owner)"}
                            {e.expenseType === "STAFF_PAYMENT" && " (Staff)"}
                            {e.category ? ` · ${e.category}` : ""}
                          </span>
                        </span>
                        <span className="font-medium shrink-0">{formatCurrency(e.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section className="rounded-lg bg-slate-50 border border-slate-200 p-4">
                <h3 className="text-sm font-semibold text-slate-800 mb-3">Cash flow</h3>
                <div className="space-y-2 text-sm font-mono">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Opening Cash</span>
                    <span>{formatCurrency(data.cash.openingCash)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700">
                    <span>+ Total Sales</span>
                    <span>+ {formatCurrency(data.sales.totalSales)}</span>
                  </div>
                  <div className="flex justify-between text-rose-600">
                    <span>− Total Purchases</span>
                    <span>− {formatCurrency(data.purchases.totalPurchases)}</span>
                  </div>
                  <div className="flex justify-between text-rose-600">
                    <span>− Total Expenses</span>
                    <span>− {formatCurrency(data.expenses.totalExpenses)}</span>
                  </div>
                  <div className="flex justify-between border-t-2 border-slate-300 pt-3 font-bold text-slate-900">
                    <span>= Expected Cash</span>
                    <span>{formatCurrency(data.cash.closingCash)}</span>
                  </div>
                </div>
              </section>

              {/* Cash Count: Actual cash + difference */}
              <section className="rounded-lg border-2 border-slate-200 bg-white p-4 space-y-3">
                <h3 className="text-sm font-semibold text-slate-800">Cash Count</h3>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Actual Cash in Drawer (PKR)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={actualCash}
                    onChange={(e) => setActualCash(e.target.value)}
                    placeholder={String(expectedCash)}
                    className="w-full px-3 py-2.5 border border-slate-200 rounded-lg text-slate-900 font-medium bg-slate-50"
                  />
                </div>
                {cashDifference != null && (
                  <div className={`flex justify-between items-center py-2 px-3 rounded-lg text-sm font-semibold ${cashDifference === 0 ? "bg-emerald-50 text-emerald-800" : cashDifference > 0 ? "bg-amber-50 text-amber-800" : "bg-rose-50 text-rose-800"}`}>
                    <span>Difference (Actual − Expected)</span>
                    <span>{cashDifference === 0 ? "Match" : `${cashDifference > 0 ? "+" : ""}${formatCurrency(cashDifference)}`}</span>
                  </div>
                )}
              </section>

              {/* Top Products Today */}
              {(data.topProductsToday?.length ?? 0) > 0 && (
                <section className="rounded-lg border border-slate-200 bg-white p-4">
                  <h3 className="text-sm font-semibold text-slate-800 mb-2">Top Products Today</h3>
                  <ul className="space-y-1.5 text-sm max-h-36 overflow-y-auto">
                    {data.topProductsToday!.map((p, i) => (
                      <li key={p.variantId} className="flex justify-between items-center gap-2 py-1 border-b border-slate-100 last:border-0">
                        <span className="min-w-0 truncate text-slate-700">
                          <span className="font-medium text-slate-500 w-5 inline-block">{i + 1}.</span> {p.name}
                        </span>
                        <span className="shrink-0 font-medium text-slate-900">{p.unitsSold} sold · {formatCurrency(p.totalAmount)}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Day Note */}
              <section>
                <label className="block text-xs font-medium text-slate-500 mb-1">Day Note (optional)</label>
                <textarea
                  value={dayNote}
                  onChange={(e) => setDayNote(e.target.value)}
                  placeholder="Remarks for this day…"
                  rows={2}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 text-sm resize-none"
                />
              </section>

              {error && <p className="text-sm text-rose-600">{error}</p>}
              <button
                type="button"
                onClick={handleConfirm}
                disabled={confirming}
                className="w-full py-3 text-sm font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {confirming ? "Closing…" : "Confirm Close Day"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
