"use client";

import React, { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

type Dealer = {
  id: number;
  name: string;
  shopName?: string | null;
  balance: number;
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

function DealerPaymentsForm() {
  const searchParams = useSearchParams();
  const dealerIdFromUrl = searchParams.get("dealerId");
  const [dealers, setDealers] = useState<Dealer[]>([]);
  const [dealerId, setDealerId] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  useEffect(() => {
    fetch("/api/dealers", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setDealers(Array.isArray(data) ? data : []))
      .catch(() => setDealers([]));
  }, []);

  useEffect(() => {
    if (dealerIdFromUrl && dealers.length > 0 && !dealerId) {
      const exists = dealers.some((d) => String(d.id) === dealerIdFromUrl);
      if (exists) setDealerId(dealerIdFromUrl);
    }
  }, [dealerIdFromUrl, dealers, dealerId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dealerId || !amount || Number(amount) <= 0) {
      setToast({ message: "Select dealer and enter amount", type: "error" });
      return;
    }
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch("/api/dealer-payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          dealerId: Number(dealerId),
          amount: Number(amount),
          paymentMethod,
          notes: notes.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed to record payment");
      setToast({ message: "Payment recorded successfully", type: "success" });
      setAmount("");
      setNotes("");
      setDealers((prev) =>
        prev.map((d) =>
          d.id === Number(dealerId) ? { ...d, balance: data.newBalance ?? d.balance - Number(amount) } : d
        )
      );
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : "Failed to record payment",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const selectedDealer = dealers.find((d) => d.id === Number(dealerId));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dealers" className="text-slate-500 hover:text-slate-700">
            ← Dealers
          </Link>
          <h2 className="text-lg font-semibold text-slate-900">Dealer Payment</h2>
        </div>
      </div>

      {toast && (
        <div
          className={`rounded-lg px-4 py-3 text-sm ${
            toast.type === "success" ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800"
          }`}
        >
          {toast.message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="max-w-md space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Dealer *</label>
          <select
            value={dealerId}
            onChange={(e) => setDealerId(e.target.value)}
            className="w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-white"
            required
          >
            <option value="">Select dealer</option>
            {dealers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} {d.shopName ? `(${d.shopName})` : ""} — Balance: {formatCurrency(d.balance)}
              </option>
            ))}
          </select>
          {selectedDealer && selectedDealer.balance > 0 && (
            <p className="text-sm text-amber-600 mt-1">
              Current balance: {formatCurrency(selectedDealer.balance)}
            </p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Amount *</label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="w-full px-4 py-2.5 rounded-lg border border-slate-200"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Payment Method</label>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="w-full px-4 py-2.5 rounded-lg border border-slate-200 bg-white"
          >
            <option value="Cash">Cash</option>
            <option value="Bank">Bank</option>
            <option value="Card">Card</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes"
            rows={2}
            className="w-full px-4 py-2.5 rounded-lg border border-slate-200"
          />
        </div>

        <button
          type="submit"
          disabled={saving || !dealerId || !amount || Number(amount) <= 0}
          className="w-full py-3 rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {saving ? "Saving…" : "Record Payment"}
        </button>
      </form>
    </div>
  );
}

export default function DealerPaymentsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-slate-500">Loading…</div>}>
      <DealerPaymentsForm />
    </Suspense>
  );
}
