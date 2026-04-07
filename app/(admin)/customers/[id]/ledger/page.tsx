"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

type Customer = {
  id: number;
  name: string;
  phone?: string | null;
  type?: string;
  balance?: number;
};

type LedgerEntry = {
  id: number;
  date: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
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

export default function CustomerLedgerPage() {
  const params = useParams();
  const customerId = params.id as string;
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");

  const fetchEntries = useCallback(async () => {
    if (!customerId) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        entityType: "CUSTOMER",
        entityId: customerId,
      });
      if (filterFrom) params.set("from", filterFrom);
      if (filterTo) params.set("to", filterTo);
      const res = await fetch(`/api/ledgers?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch ledger");
      const data = await res.json();
      let raw = data.entries ?? [];
      if (raw.length === 0) {
        const fallback = await fetch(
          `/api/ledger?partyType=CUSTOMER&partyId=${customerId}`
        );
        const fb = await fallback.json();
        raw = (fb.entries ?? []).map((e: { id: string; createdAt: string; description: string | null; debit: number; credit: number; balance: number }) => ({
          id: e.id,
          date: e.createdAt,
          description: e.description ?? "",
          debit: e.debit,
          credit: e.credit,
          balance: e.balance,
        }));
      }
      setEntries(raw);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load ledger");
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [customerId, filterFrom, filterTo]);

  const fetchCustomer = useCallback(async () => {
    if (!customerId) return;
    try {
      const res = await fetch("/api/customers");
      if (!res.ok) return;
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      const found = list.find((c: { id: number }) => String(c.id) === customerId) ?? null;
      setCustomer(found);
    } catch {
      setCustomer(null);
    }
  }, [customerId]);

  useEffect(() => {
    fetchCustomer();
  }, [fetchCustomer]);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  const runningBalance =
    entries.length > 0 ? entries[entries.length - 1].balance : customer?.balance ?? 0;

  if (!customer) {
    return (
      <div className="space-y-6">
        <p className="text-slate-500">Customer not found.</p>
        <Link href="/customers" className="text-sm text-slate-600 hover:underline">
          ← Back to Customers
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <Link href="/customers" className="text-slate-500 hover:text-slate-700">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{customer.name} – Ledger</h2>
            <p className="text-sm text-slate-500">
              Balance: <span className="font-semibold text-amber-600">{formatCurrency(runningBalance)}</span>
            </p>
          </div>
        </div>
      </div>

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
        <button
          type="button"
          onClick={() => {
            setFilterFrom("");
            setFilterTo("");
          }}
          className="px-3 py-2 text-sm rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
        >
          Clear
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto max-h-[calc(100vh-320px)]">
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
                    No ledger entries yet.
                  </td>
                </tr>
              ) : (
                entries.map((e) => (
                  <tr key={e.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {formatDate(e.date)}
                    </td>
                    <td className="px-4 py-3 text-slate-800">{e.description}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {e.debit > 0 ? (
                        <span className="text-amber-600 font-medium">{formatCurrency(e.debit)}</span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {e.credit > 0 ? (
                        <span className="text-emerald-600 font-medium">{formatCurrency(e.credit)}</span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-800 whitespace-nowrap">
                      {formatCurrency(e.balance)}
                    </td>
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
