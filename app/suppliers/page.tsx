"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";

type Supplier = { id: string; name: string; phone?: string | null; balance: number };

const inputBase =
  "w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-200 focus:border-slate-300 transition-all";

function formatCurrency(n: number): string {
  return Number.isFinite(n)
    ? n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "0.00";
}

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createPhone, setCreatePhone] = useState("");
  const [createAddress, setCreateAddress] = useState("");
  const [createOpeningBalance, setCreateOpeningBalance] = useState("");
  const [createOpeningType, setCreateOpeningType] = useState<"debit" | "credit">("debit");
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState("");

  const fetchSuppliers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/suppliers", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch suppliers");
      const data = await res.json();
      setSuppliers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load suppliers");
      setSuppliers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSuppliers();
  }, [fetchSuppliers]);

  const filtered = useMemo(() => {
    if (!search.trim()) return suppliers;
    const q = search.toLowerCase();
    return suppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.phone ?? "").toLowerCase().includes(q)
    );
  }, [suppliers, search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createName.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: createName.trim(),
          phone: createPhone.trim() || undefined,
          address: createAddress.trim() || undefined,
          openingBalance: parseFloat(createOpeningBalance) || 0,
          openingBalanceType:
            (parseFloat(createOpeningBalance) || 0) > 0 ? createOpeningType : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create supplier");
      setCreateName("");
      setCreatePhone("");
      setCreateAddress("");
      setCreateOpeningBalance("");
      setCreateOpeningType("debit");
      setModalOpen(false);
      fetchSuppliers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create supplier");
    } finally {
      setCreating(false);
    }
  };

  const closeModal = () => {
    setModalOpen(false);
    setCreateName("");
    setCreatePhone("");
    setCreateAddress("");
    setCreateOpeningBalance("");
    setCreateOpeningType("debit");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-lg font-semibold text-slate-900">Suppliers</h2>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors"
        >
          + New Supplier
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100">
          <input
            type="search"
            placeholder="Search by name or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full max-w-xs px-3 py-1.5 text-sm rounded-lg border border-slate-200"
          />
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-4 py-3 font-medium text-slate-600">Supplier Name</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Phone</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Balance</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-12 text-center text-slate-500">
                  Loading...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-12 text-center text-slate-500">
                  No suppliers yet. Create one to get started.
                </td>
              </tr>
            ) : (
              filtered.map((s) => (
                <tr
                  key={s.id}
                  className="border-b border-slate-100 hover:bg-slate-50/50"
                >
                  <td className="px-4 py-3 text-slate-800 font-medium">{s.name}</td>
                  <td className="px-4 py-3 text-slate-600">{s.phone || "-"}</td>
                  <td className="px-4 py-3 text-right text-slate-800 font-medium">
                    {formatCurrency(s.balance)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/suppliers/${s.id}`}
                      className="text-sm font-medium text-slate-600 hover:text-slate-800"
                    >
                      View Ledger
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create Supplier Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/30"
            onClick={closeModal}
            aria-hidden="true"
          />
          <div
            className="relative w-full max-w-md rounded-xl bg-white shadow-xl border border-slate-200 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-slate-900 mb-4">
              New Supplier
            </h3>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1.5">
                  Name
                </label>
                <input
                  type="text"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  required
                  placeholder="Supplier name"
                  className={inputBase}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1.5">
                  Phone
                </label>
                <input
                  type="text"
                  value={createPhone}
                  onChange={(e) => setCreatePhone(e.target.value)}
                  placeholder="Phone number"
                  className={inputBase}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1.5">
                  Address
                </label>
                <textarea
                  value={createAddress}
                  onChange={(e) => setCreateAddress(e.target.value)}
                  placeholder="Address"
                  rows={2}
                  className={inputBase}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1.5">
                  Opening Balance
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={createOpeningBalance}
                  onChange={(e) => setCreateOpeningBalance(e.target.value)}
                  placeholder="0.00"
                  className={inputBase}
                />
                {(parseFloat(createOpeningBalance) || 0) > 0 && (
                  <div className="mt-2">
                    <label className="block text-xs font-medium text-slate-500 mb-1">
                      Balance type
                    </label>
                    <select
                      value={createOpeningType}
                      onChange={(e) =>
                        setCreateOpeningType(e.target.value as "debit" | "credit")
                      }
                      className={inputBase}
                    >
                      <option value="debit">Supplier owes us (Debit)</option>
                      <option value="credit">We owe supplier (Credit)</option>
                    </select>
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating || !createName.trim()}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {creating ? "Saving…" : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
