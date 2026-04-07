"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

type Dealer = { id: number; name: string; shopName?: string | null; whatsapp?: string | null; phone?: string | null; balance: number };

type LedgerEntry = {
  id: number;
  date: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
  referenceType: string | null;
  referenceId: string | null;
};

function formatDate(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleDateString("en-CA", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

export default function DealerLedgerPage() {
  const params = useParams();
  const dealerId = params.id as string;
  const [dealer, setDealer] = useState<Dealer | null>(null);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDesc, setPaymentDesc] = useState("");
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");
  const [filterType, setFilterType] = useState("");
  const [filterInvoice, setFilterInvoice] = useState("");

  const fetchEntries = useCallback(async () => {
    if (!dealerId) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (filterFrom) params.set("from", filterFrom);
      if (filterTo) params.set("to", filterTo);
      if (filterType) params.set("type", filterType);
      if (filterInvoice.trim()) params.set("invoice", filterInvoice.trim());
      const qs = params.toString();
      const res = await fetch(
        `/api/dealers/${dealerId}/ledger${qs ? `?${qs}` : ""}`
      );
      if (!res.ok) throw new Error("Failed to fetch ledger");
      const data = await res.json();
      setEntries(data.entries ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load ledger");
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [dealerId, filterFrom, filterTo, filterType, filterInvoice]);

  const fetchDealer = useCallback(async () => {
    if (!dealerId) return;
    try {
      const res = await fetch("/api/dealers");
      if (!res.ok) return;
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      const found = list.find((d: { id: number }) => String(d.id) === dealerId) ?? null;
      setDealer(found);
    } catch {
      setDealer(null);
    }
  }, [dealerId]);

  useEffect(() => {
    fetchDealer();
  }, [fetchDealer]);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(paymentAmount) || 0;
    if (amount <= 0) return;
    try {
      const res = await fetch("/api/dealer-payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dealerId: Number(dealerId),
          amount,
          paymentMethod: "Cash",
          notes: paymentDesc.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed to add payment");
      }
      setShowPaymentModal(false);
      setPaymentAmount("");
      setPaymentDesc("");
      fetchEntries();
      fetchDealer();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to add payment");
    }
  };

  const runningBalance = entries.length > 0 ? entries[entries.length - 1].balance : (dealer?.balance ?? 0);
  const hasBalance = runningBalance > 0;
  const whatsappNumber = dealer?.whatsapp ?? dealer?.phone ?? "";

  const sendWhatsAppReminder = () => {
    const msg = encodeURIComponent(
      `Reminder: Your outstanding balance is ${formatCurrency(runningBalance)}. Please clear your dues at the earliest.`
    );
    const num = whatsappNumber.replace(/\D/g, "");
    if (num) {
      window.open(`https://wa.me/${num}?text=${msg}`, "_blank");
    } else {
      alert("No WhatsApp/phone number for this dealer.");
    }
  };

  if (!dealer) {
    return (
      <div className="space-y-6">
        <p className="text-slate-500">Dealer not found.</p>
        <Link href="/dealers" className="text-sm text-slate-600 hover:underline">
          ← Back to Dealers
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <Link
            href="/dealers"
            className="text-slate-500 hover:text-slate-700"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {dealer.name} {dealer.shopName ? `(${dealer.shopName})` : ""} – Ledger
            </h2>
            <p className="text-sm text-slate-500">
              Balance: <span className="font-semibold text-amber-600">{formatCurrency(runningBalance)}</span>
            </p>
            {hasBalance && (
              <p className="text-sm text-amber-600 mt-1">
                Reminder: Your outstanding balance is {formatCurrency(runningBalance)}.
              </p>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          {hasBalance && whatsappNumber && (
            <button
              type="button"
              onClick={sendWhatsAppReminder}
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 flex items-center gap-2"
            >
              <span>Send WhatsApp Reminder</span>
            </button>
          )}
          <button
          type="button"
          onClick={() => setShowPaymentModal(true)}
          className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition-colors"
        >
          + Record Payment
        </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-4 items-end rounded-lg border border-slate-200 bg-slate-50/50 p-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">From</label>
          <input
            type="date"
            value={filterFrom}
            onChange={(e) => setFilterFrom(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">To</label>
          <input
            type="date"
            value={filterTo}
            onChange={(e) => setFilterTo(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Type</label>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200"
          >
            <option value="">All</option>
            <option value="SALE">Sale</option>
            <option value="PAYMENT">Payment</option>
            <option value="ADJUSTMENT">Adjustment</option>
            <option value="RETURN">Return</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Invoice</label>
          <input
            type="text"
            value={filterInvoice}
            onChange={(e) => setFilterInvoice(e.target.value)}
            placeholder="Invoice number"
            className="px-3 py-2 text-sm rounded-lg border border-slate-200"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setFilterFrom("");
            setFilterTo("");
            setFilterType("");
            setFilterInvoice("");
          }}
          className="px-3 py-2 text-sm rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
        >
          Clear
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto max-h-[calc(100vh-380px)]">
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10 bg-slate-50 border-b-2 border-slate-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Date</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Description</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Debit</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Credit</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Balance</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                    Loading…
                  </td>
                </tr>
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                    No ledger entries yet. Sales will appear here.
                  </td>
                </tr>
              ) : (
                entries.map((entry) => (
                  <tr key={entry.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {formatDate(entry.date)}
                    </td>
                    <td className="px-4 py-3 text-slate-800">{entry.description}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {entry.debit > 0 ? (
                        <span className="text-amber-600 font-medium">
                          {formatCurrency(entry.debit)}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {entry.credit > 0 ? (
                        <span className="text-emerald-600 font-medium">
                          {formatCurrency(entry.credit)}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-800 whitespace-nowrap">
                      {formatCurrency(entry.balance)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">Record Payment</h3>
            <form onSubmit={handleAddPayment} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Amount</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-4 py-2 rounded-lg border border-slate-200"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Description (optional)</label>
                <input
                  type="text"
                  value={paymentDesc}
                  onChange={(e) => setPaymentDesc(e.target.value)}
                  placeholder="Payment received"
                  className="w-full px-4 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setShowPaymentModal(false);
                    setPaymentAmount("");
                    setPaymentDesc("");
                  }}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  Add Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
