"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type ChartOfAccount = { id: number; name: string; code: string; type: string };

type JournalLine = {
  id: string;
  accountId: string;
  accountLabel: string;
  debit: string;
  credit: string;
};

const inputBase =
  "w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-200 focus:border-slate-300 transition-all";

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

export default function JournalNewPage() {
  const [accounts, setAccounts] = useState<ChartOfAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [reference, setReference] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [memo, setMemo] = useState("");
  const [lines, setLines] = useState<JournalLine[]>([
    { id: "1", accountId: "", accountLabel: "", debit: "", credit: "" },
    { id: "2", accountId: "", accountLabel: "", debit: "", credit: "" },
  ]);

  const fetchAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/chart-of-accounts");
      if (!res.ok) throw new Error("Failed to fetch accounts");
      const data = await res.json();
      setAccounts(Array.isArray(data) ? data : []);
    } catch {
      setAccounts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const totalDebit = lines.reduce((sum, l) => sum + (parseFloat(l.debit) || 0), 0);
  const totalCredit = lines.reduce((sum, l) => sum + (parseFloat(l.credit) || 0), 0);
  const difference = totalDebit - totalCredit;
  const isBalanced = Math.abs(difference) < 0.001;
  const validLines = lines.filter(
    (l) => l.accountId && ((parseFloat(l.debit) || 0) > 0 || (parseFloat(l.credit) || 0) > 0)
  );
  const canSave = isBalanced && validLines.length >= 2;

  const addLine = () => {
    setLines((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        accountId: "",
        accountLabel: "",
        debit: "",
        credit: "",
      },
    ]);
  };

  const removeLine = (id: string) => {
    if (lines.length <= 2) return;
    setLines((prev) => prev.filter((l) => l.id !== id));
  };

  const updateLine = (id: string, field: keyof JournalLine, value: string) => {
    setLines((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        const next = { ...l, [field]: value };
        if (field === "accountId") {
          const acc = accounts.find((a) => a.id === Number(value));
          next.accountLabel = acc ? `${acc.code} – ${acc.name}` : "";
        }
        return next;
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      const payload = {
        reference: reference.trim() || null,
        date,
        memo: memo.trim() || null,
        lines: lines
          .filter((l) => l.accountId)
          .map((l) => ({
            accountId: Number(l.accountId),
            debit: parseFloat(l.debit) || 0,
            credit: parseFloat(l.credit) || 0,
          }))
          .filter((l) => l.debit > 0 || l.credit > 0),
      };

      const res = await fetch("/api/journal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to save journal entry");

      setReference("");
      setDate(new Date().toISOString().split("T")[0]);
      setMemo("");
      setLines([
        { id: crypto.randomUUID(), accountId: "", accountLabel: "", debit: "", credit: "" },
        { id: crypto.randomUUID(), accountId: "", accountLabel: "", debit: "", credit: "" },
      ]);
      setToast("Journal entry saved successfully");
      setTimeout(() => setToast(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/" className="text-slate-500 hover:text-slate-700">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </Link>
        <div>
          <h2 className="text-lg font-semibold text-slate-900">New Journal Entry</h2>
          <p className="text-sm text-slate-500">Double-entry accounting</p>
        </div>
      </div>

      {toast && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
          {toast}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-800 mb-4">Header</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1.5">Reference</label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="e.g. INV-001"
                className={inputBase}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1.5">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputBase}
              />
            </div>
            <div className="md:col-span-1">
              <label className="block text-sm font-medium text-slate-600 mb-1.5">Memo</label>
              <input
                type="text"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder="Description"
                className={inputBase}
              />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">Lines</h3>
            <button
              type="button"
              onClick={addLine}
              className="text-sm font-medium text-slate-600 hover:text-slate-800"
            >
              + Add Line
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-left px-4 py-3 font-medium text-slate-600 w-[40%]">Account</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-600 w-[25%]">Debit</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-600 w-[25%]">Credit</th>
                  <th className="w-12" />
                </tr>
              </thead>
              <tbody>
                {lines.map((line) => (
                  <tr key={line.id} className="border-b border-slate-100">
                    <td className="px-4 py-3">
                      <select
                        value={line.accountId}
                        onChange={(e) => updateLine(line.id, "accountId", e.target.value)}
                        className={inputBase}
                      >
                        <option value="">Select account</option>
                        {accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.code} – {a.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.debit}
                        onChange={(e) => updateLine(line.id, "debit", e.target.value)}
                        placeholder="0.00"
                        className={`${inputBase} text-right`}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.credit}
                        onChange={(e) => updateLine(line.id, "credit", e.target.value)}
                        placeholder="0.00"
                        className={`${inputBase} text-right`}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => removeLine(line.id)}
                        disabled={lines.length <= 2}
                        className="text-slate-400 hover:text-rose-600 disabled:opacity-30 disabled:cursor-not-allowed"
                        title="Remove line"
                      >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-6 py-4 bg-slate-50 border-t-2 border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-6">
              <span className="text-sm text-slate-600">
                Total Debit: <strong className="text-slate-800">{formatCurrency(totalDebit)}</strong>
              </span>
              <span className="text-sm text-slate-600">
                Total Credit: <strong className="text-slate-800">{formatCurrency(totalCredit)}</strong>
              </span>
              <span
                className={`text-sm font-medium ${
                  isBalanced ? "text-emerald-600" : "text-rose-600"
                }`}
              >
                {isBalanced ? "Balanced" : `Difference: ${formatCurrency(difference)}`}
              </span>
            </div>
            <button
              type="submit"
              disabled={!canSave || saving}
              className="px-5 py-2.5 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? "Saving…" : "Save Journal Entry"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
