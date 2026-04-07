"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type Account = {
  id: number;
  name: string;
  type: string;
  balance: number;
  createdAt: string;
  transactions: AccountTransaction[];
};

type AccountTransaction = {
  id: number;
  accountId: number;
  type: string;
  amount: number;
  description: string | null;
  createdAt: string;
};

const inputBase =
  "w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200 focus:border-slate-300 transition-all";

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-CA", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateStr;
  }
}

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createName, setCreateName] = useState("");
  const [createType, setCreateType] = useState<"CASH" | "BANK">("CASH");
  const [creating, setCreating] = useState(false);

  const [txModal, setTxModal] = useState<Account | null>(null);
  const [txType, setTxType] = useState<"DEBIT" | "CREDIT">("DEBIT");
  const [txAmount, setTxAmount] = useState("");
  const [txDescription, setTxDescription] = useState("");
  const [txSaving, setTxSaving] = useState(false);

  const [expandedId, setExpandedId] = useState<number | null>(null);

  const fetchAccounts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/accounts");
      if (!res.ok) throw new Error("Failed to fetch accounts");
      const data = await res.json();
      setAccounts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load accounts");
      setAccounts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = createName.trim();
    if (!name) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, type: createType }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create");
      setCreateName("");
      setCreateType("CASH");
      fetchAccounts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create account");
    } finally {
      setCreating(false);
    }
  };

  const openTxModal = (account: Account) => {
    setTxModal(account);
    setTxType("DEBIT");
    setTxAmount("");
    setTxDescription("");
  };

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!txModal) return;
    const amount = Number(txAmount);
    if (!amount || amount <= 0) return;
    setTxSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/account-transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: txModal.id,
          type: txType,
          amount,
          description: txDescription.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to add transaction");
      setTxModal(null);
      fetchAccounts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add transaction");
    } finally {
      setTxSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-900">Cash & Bank Accounts</h2>
        <Link
          href="/accounts/chart"
          className="text-sm font-medium text-slate-600 hover:text-slate-800"
        >
          Chart of Accounts →
        </Link>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Create account */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-800 mb-4">Create Account</h3>
        <form onSubmit={handleCreateAccount} className="flex flex-wrap items-end gap-4">
          <div className="min-w-[200px]">
            <label className="block text-xs font-medium text-slate-600 mb-1">Name</label>
            <input
              type="text"
              value={createName}
              onChange={(e) => setCreateName(e.target.value)}
              placeholder="e.g. Main Cash, HDFC Bank"
              className={inputBase}
            />
          </div>
          <div className="min-w-[140px]">
            <label className="block text-xs font-medium text-slate-600 mb-1">Type</label>
            <select
              value={createType}
              onChange={(e) => setCreateType(e.target.value as "CASH" | "BANK")}
              className={inputBase}
            >
              <option value="CASH">Cash</option>
              <option value="BANK">Bank</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={creating || !createName.trim()}
            className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {creating ? "Creating…" : "Create Account"}
          </button>
        </form>
      </div>

      {/* Accounts list */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-4 py-3 font-medium text-slate-600">Account</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Type</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Balance</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                  Loading…
                </td>
              </tr>
            ) : accounts.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                  No accounts yet. Create a Cash or Bank account above.
                </td>
              </tr>
            ) : (
              accounts.map((acc) => (
                <React.Fragment key={acc.id}>
                  <tr className="border-b border-slate-100 hover:bg-slate-50/50">
                    <td className="px-4 py-3 text-slate-800 font-medium">{acc.name}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                          acc.type === "CASH"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-blue-100 text-blue-800"
                        }`}
                      >
                        {acc.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-800">
                      {formatCurrency(acc.balance)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openTxModal(acc)}
                        className="text-xs font-medium text-slate-600 hover:text-slate-800 hover:underline mr-3"
                      >
                        Add Transaction
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(expandedId === acc.id ? null : acc.id)
                        }
                        className="text-xs font-medium text-slate-600 hover:text-slate-800 hover:underline"
                      >
                        {expandedId === acc.id ? "Hide" : "View"} History
                      </button>
                    </td>
                  </tr>
                  {expandedId === acc.id && (
                    <tr className="bg-slate-50/50">
                      <td colSpan={4} className="px-4 py-4">
                        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
                          <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                            Transaction History — {acc.name}
                          </div>
                          <div className="max-h-64 overflow-y-auto">
                            {!acc.transactions?.length ? (
                              <div className="px-4 py-6 text-center text-slate-500 text-sm">
                                No transactions yet.
                              </div>
                            ) : (
                              <table className="w-full text-sm">
                                <thead>
                                  <tr className="bg-slate-50/80 border-b border-slate-200">
                                    <th className="text-left px-4 py-2 font-medium text-slate-600 text-xs">
                                      Date
                                    </th>
                                    <th className="text-left px-4 py-2 font-medium text-slate-600 text-xs">
                                      Type
                                    </th>
                                    <th className="text-left px-4 py-2 font-medium text-slate-600 text-xs">
                                      Description
                                    </th>
                                    <th className="text-right px-4 py-2 font-medium text-slate-600 text-xs">
                                      Amount
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {acc.transactions.map((tx) => (
                                    <tr
                                      key={tx.id}
                                      className="border-b border-slate-100 last:border-0"
                                    >
                                      <td className="px-4 py-2 text-slate-600 text-xs">
                                        {formatDate(tx.createdAt)}
                                      </td>
                                      <td className="px-4 py-2">
                                        <span
                                          className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                                            tx.type === "DEBIT"
                                              ? "bg-emerald-100 text-emerald-800"
                                              : "bg-rose-100 text-rose-800"
                                          }`}
                                        >
                                          {tx.type}
                                        </span>
                                      </td>
                                      <td className="px-4 py-2 text-slate-600">
                                        {tx.description || "—"}
                                      </td>
                                      <td
                                        className={`px-4 py-2 text-right font-medium ${
                                          tx.type === "DEBIT"
                                            ? "text-emerald-600"
                                            : "text-rose-600"
                                        }`}
                                      >
                                        {tx.type === "DEBIT" ? "+" : "-"}
                                        {formatCurrency(tx.amount)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add transaction modal */}
      {txModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl p-6">
            <h3 className="text-base font-semibold text-slate-900 mb-4">
              Add Transaction — {txModal.name}
            </h3>
            <form onSubmit={handleAddTransaction} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Type
                </label>
                <select
                  value={txType}
                  onChange={(e) => setTxType(e.target.value as "DEBIT" | "CREDIT")}
                  className={inputBase}
                >
                  <option value="DEBIT">Debit (money in)</option>
                  <option value="CREDIT">Credit (money out)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Amount
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  placeholder="0.00"
                  className={inputBase}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Description (optional)
                </label>
                <input
                  type="text"
                  value={txDescription}
                  onChange={(e) => setTxDescription(e.target.value)}
                  placeholder="e.g. Cash sale, Bank deposit"
                  className={inputBase}
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={txSaving || !txAmount || Number(txAmount) <= 0}
                  className="flex-1 px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {txSaving ? "Saving…" : "Add Transaction"}
                </button>
                <button
                  type="button"
                  onClick={() => setTxModal(null)}
                  className="px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
