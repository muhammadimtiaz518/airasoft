"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type ZakatData = {
  cashBalance: number;
  bankBalance: number;
  stockValue: number;
  customerReceivables: number;
  totalAssets: number;
  zakatRate: number;
  zakatPayable: number;
  zakatPaid: number;
  settings: { zakatMonth: string; zakatDay: number; reminderDaysBefore: number };
};

type ZakatPayment = { id: number; amount: number; date: string; notes: string | null };

const inputBase =
  "w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-200 focus:border-slate-300";

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

export default function ZakatReportPage() {
  const router = useRouter();
  const [data, setData] = useState<ZakatData | null>(null);
  const [payments, setPayments] = useState<ZakatPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [calcRes, paymentsRes] = await Promise.all([
        fetch("/api/islamic-finance/zakat", { credentials: "include" }),
        fetch("/api/islamic-finance/zakat/payments", { credentials: "include" }),
      ]);
      if (calcRes.status === 401) {
        router.replace("/login");
        return;
      }
      if (calcRes.status === 403) {
        setError("Owner access required");
        setData(null);
        return;
      }
      if (!calcRes.ok) throw new Error("Failed to fetch zakat");
      const calcData = await calcRes.json();
      setData(calcData);
      const payData = paymentsRes.ok ? await paymentsRes.json() : [];
      setPayments(Array.isArray(payData) ? payData : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  if (loading) {
    return (
      <div className="space-y-6">
        <h1 className="text-xl font-semibold text-slate-900">Zakat Report</h1>
        <div className="p-8 text-center text-slate-500">Loading…</div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="space-y-6">
        <h1 className="text-xl font-semibold text-slate-900">Zakat Report</h1>
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">{error}</div>
        <Link href="/dashboard" className="text-sm font-medium text-slate-600 hover:text-slate-900">← Back to Dashboard</Link>
      </div>
    );
  }

  const d = data!;

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(amount);
    if (!amount || amt <= 0) return;
    setSaving(true);
    try {
      const res = await fetch("/api/islamic-finance/zakat/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ amount: amt, date: date || new Date().toISOString().slice(0, 10), notes: notes.trim() || null }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error ?? "Failed");
      }
      setToast("Zakat payment recorded");
      setAmount("");
      setNotes("");
      setShowForm(false);
      fetchAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-xl font-semibold text-slate-900">Zakat Report</h1>
        <div className="flex gap-6">
          <Link href="/accounting/charity" className="text-sm font-medium text-slate-600 hover:text-slate-900">Charity / Sadaqah</Link>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="px-4 py-2 rounded-lg bg-slate-800 text-white text-sm font-medium hover:bg-slate-700"
          >
            {showForm ? "Cancel" : "+ Record Zakat Payment"}
          </button>
        </div>
      </div>

      {toast && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">{toast}</div>
      )}

      {showForm && (
        <form onSubmit={handleRecordPayment} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Record Zakat Payment</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Amount (PKR)</label>
              <input type="number" step="0.01" min="0" required className={inputBase} value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Date</label>
              <input type="date" className={inputBase} value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>
          <div className="mb-4">
            <label className="block text-sm font-medium text-slate-700 mb-1">Notes (optional)</label>
            <textarea className={inputBase + " min-h-[80px]"} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <button type="submit" disabled={saving} className="px-4 py-2.5 rounded-lg bg-slate-800 text-white text-sm font-medium hover:bg-slate-700 disabled:opacity-50">
            {saving ? "Saving…" : "Save"}
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Total Assets</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrency(d.totalAssets)} PKR</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Zakat Payable ({d.zakatRate}%)</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrency(d.zakatPayable)} PKR</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Zakat Paid (This Year)</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">{formatCurrency(d.zakatPaid)} PKR</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Due Date</p>
          <p className="text-lg font-semibold text-slate-900 mt-1">{d.settings.zakatMonth} {d.settings.zakatDay}</p>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <h3 className="font-semibold text-slate-900 p-4 border-b border-slate-200">Asset Breakdown</h3>
        <div className="p-4 space-y-2">
          <div className="flex justify-between text-sm"><span className="text-slate-600">Cash Balance</span><span className="font-medium">{formatCurrency(d.cashBalance)} PKR</span></div>
          <div className="flex justify-between text-sm"><span className="text-slate-600">Bank Balance</span><span className="font-medium">{formatCurrency(d.bankBalance)} PKR</span></div>
          <div className="flex justify-between text-sm"><span className="text-slate-600">Stock Value</span><span className="font-medium">{formatCurrency(d.stockValue)} PKR</span></div>
          <div className="flex justify-between text-sm"><span className="text-slate-600">Customer Receivables</span><span className="font-medium">{formatCurrency(d.customerReceivables)} PKR</span></div>
        </div>
      </div>

      {payments.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <h3 className="font-semibold text-slate-900 p-4 border-b border-slate-200">Zakat Payments</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-left px-4 py-3 font-medium text-slate-700">Date</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-700">Amount</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-700">Notes</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} className="border-b border-slate-100">
                    <td className="px-4 py-3">{p.date?.slice(0, 10)}</td>
                    <td className="px-4 py-3 text-right font-medium">{formatCurrency(p.amount)} PKR</td>
                    <td className="px-4 py-3 text-slate-600">{p.notes || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
