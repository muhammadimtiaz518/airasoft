"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";

const EXPENSE_TYPES = [
  { value: "SHOP_EXPENSE", label: "Shop Expense" },
  { value: "STAFF_PAYMENT", label: "Staff Payment" },
  { value: "OWNER_WITHDRAWAL", label: "Owner Withdrawal" },
] as const;

const CATEGORIES_BY_TYPE: Record<string, string[]> = {
  SHOP_EXPENSE: ["Tea", "Transport", "Electricity", "Internet", "Repair", "Packaging", "Other"],
  STAFF_PAYMENT: ["Salary", "Advance", "Bonus", "Commission", "Other"],
  OWNER_WITHDRAWAL: [], // No category; use Reason + Note
};

function getTypeTag(value: string | null): { label: string; className: string } {
  switch (value) {
    case "SHOP_EXPENSE":
      return { label: "Shop", className: "bg-slate-100 text-slate-700 border-slate-200" };
    case "STAFF_PAYMENT":
      return { label: "Staff", className: "bg-blue-50 text-blue-800 border-blue-200" };
    case "OWNER_WITHDRAWAL":
    case "HOME_WITHDRAWAL": // legacy
      return { label: "Owner", className: "bg-violet-50 text-violet-800 border-violet-200" };
    default:
      return { label: "—", className: "bg-slate-100 text-slate-500 border-slate-200" };
  }
}

type Expense = {
  id: number;
  date: string;
  amount: number;
  description: string;
  category: string | null;
  expenseType: string | null;
  note?: string | null;
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

export function ExpensesSlidePanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(false);
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [expenseType, setExpenseType] = useState<string>("SHOP_EXPENSE");
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const isOwnerWithdrawal = expenseType === "OWNER_WITHDRAWAL";

  const categoryOptions = useMemo(
    () => CATEGORIES_BY_TYPE[expenseType] ?? CATEGORIES_BY_TYPE.SHOP_EXPENSE,
    [expenseType]
  );

  const totalsByType = useMemo(() => {
    const shop = expenses.filter((e) => e.expenseType === "SHOP_EXPENSE").reduce((s, e) => s + e.amount, 0);
    const staff = expenses.filter((e) => e.expenseType === "STAFF_PAYMENT").reduce((s, e) => s + e.amount, 0);
    const owner = expenses
      .filter((e) => e.expenseType === "OWNER_WITHDRAWAL" || e.expenseType === "HOME_WITHDRAWAL")
      .reduce((s, e) => s + e.amount, 0);
    return { shop, staff, owner, total: shop + staff + owner };
  }, [expenses]);

  const fetchExpenses = useCallback(() => {
    setLoading(true);
    fetch(`/api/expenses?date=${encodeURIComponent(date)}`, { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setExpenses(Array.isArray(data) ? data : []))
      .catch(() => setExpenses([]))
      .finally(() => setLoading(false));
  }, [date]);

  useEffect(() => {
    if (!open) return;
    fetchExpenses();
  }, [open, fetchExpenses]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const amt = parseFloat(amount);
    if (!Number.isFinite(amt) || amt < 0) {
      setError("Enter a valid amount");
      return;
    }
    if (!description.trim()) {
      setError(isOwnerWithdrawal ? "Reason is required" : "Description is required");
      return;
    }
    setSubmitting(true);
    fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        date,
        amount: amt,
        description: description.trim(),
        expenseType: expenseType || undefined,
        category: isOwnerWithdrawal ? undefined : (category.trim() || undefined),
        note: isOwnerWithdrawal && note.trim() ? note.trim() : undefined,
      }),
    })
      .then((r) => {
        if (!r.ok) return r.json().then((d) => Promise.reject(new Error(d.error || "Failed")));
        return r.json();
      })
      .then(() => {
        setAmount("");
        setDescription("");
        setCategory("");
        setNote("");
        fetchExpenses();
      })
      .catch((err) => setError(err.message || "Failed to add expense"))
      .finally(() => setSubmitting(false));
  };

  const handleDelete = (id: number) => {
    if (!confirm("Delete this expense?")) return;
    fetch(`/api/expenses/${id}`, { method: "DELETE", credentials: "include" })
      .then((r) => {
        if (!r.ok) throw new Error("Failed");
        fetchExpenses();
      })
      .catch(() => setError("Failed to delete"));
  };

  return (
    <div
      className={`fixed inset-0 z-[100] flex justify-end transition-opacity duration-100 ease-out ${
        open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
      }`}
      style={{ visibility: open ? "visible" : "hidden" }}
      aria-hidden={!open}
    >
      <div className="absolute inset-0 bg-black/30" onClick={open ? onClose : undefined} aria-hidden />
      <div className="relative w-full max-w-md bg-white shadow-xl flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">Expenses</h2>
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
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 bg-white"
            />
          </div>
          <form onSubmit={handleSubmit} className="space-y-3 p-4 rounded-lg bg-slate-50 border border-slate-200 shadow-sm">
            <p className="text-sm font-medium text-slate-800">Add expense</p>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Expense Type</label>
              <select
                value={expenseType}
                onChange={(e) => {
                  setExpenseType(e.target.value);
                  setCategory("");
                  setNote("");
                }}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 bg-white"
              >
                {EXPENSE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Amount</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 bg-white"
                placeholder="0"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">
                {isOwnerWithdrawal ? "Reason" : "Description"}
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 bg-white"
                placeholder={isOwnerWithdrawal ? "e.g. Personal use, Family expense" : "e.g. Tea, Staff salary"}
              />
            </div>
            {isOwnerWithdrawal && (
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Note (optional)</label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 bg-white"
                  placeholder="Additional note"
                />
              </div>
            )}
            {!isOwnerWithdrawal && (
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 bg-white"
                >
                  <option value="">— Select —</option>
                  {categoryOptions.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            )}
            {error && <p className="text-sm text-rose-600">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {submitting ? "Adding…" : "Add expense"}
            </button>
          </form>
          <div>
            <p className="text-sm font-medium text-slate-700 mb-2">Expenses for selected date</p>
            {loading ? (
              <p className="text-sm text-slate-500">Loading…</p>
            ) : expenses.length === 0 ? (
              <p className="text-sm text-slate-500">No expenses for this date.</p>
            ) : (
              <ul className="space-y-2">
                {expenses.map((e) => {
                  const tag = getTypeTag(e.expenseType);
                  return (
                    <li
                      key={e.id}
                      className="flex items-center justify-between gap-2 py-2.5 px-3 rounded-lg bg-white border border-slate-200 shadow-sm"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`inline-flex items-center px-1.5 py-0.5 text-xs font-medium rounded border ${tag.className}`}>
                            [{tag.label}]
                          </span>
                          <p className="text-sm font-medium text-slate-800 truncate">{e.description}</p>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {e.category ? `${e.category} · ` : ""}{e.date}
                          {(e.expenseType === "OWNER_WITHDRAWAL" || e.expenseType === "HOME_WITHDRAWAL") && e.note ? ` · ${e.note}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-medium text-slate-900">{formatCurrency(e.amount)}</span>
                        <button
                          type="button"
                          onClick={() => handleDelete(e.id)}
                          className="text-slate-400 hover:text-rose-600 text-xs"
                        >
                          Delete
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Owner Khata: total owner withdrawals for selected date */}
          {!loading && totalsByType.owner > 0 && (
            <div className="rounded-lg border border-violet-200 bg-violet-50/80 p-4">
              <p className="text-sm font-semibold text-violet-900 mb-1">Owner Khata</p>
              <p className="text-xs text-violet-700 mb-2">Total owner withdrawals for this date</p>
              <p className="text-lg font-bold text-violet-900">{formatCurrency(totalsByType.owner)}</p>
            </div>
          )}

          {/* Daily summary by type */}
          {!loading && expenses.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
              <p className="text-sm font-semibold text-slate-800 mb-3">Daily summary</p>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Shop expenses</span>
                <span className="font-medium text-slate-900">{formatCurrency(totalsByType.shop)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Owner withdrawals</span>
                <span className="font-medium text-violet-800">{formatCurrency(totalsByType.owner)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-600">Staff payments</span>
                <span className="font-medium text-blue-800">{formatCurrency(totalsByType.staff)}</span>
              </div>
              <div className="flex justify-between text-sm font-semibold border-t border-slate-200 pt-2 mt-2">
                <span className="text-slate-800">Total</span>
                <span className="text-slate-900">{formatCurrency(totalsByType.total)}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
