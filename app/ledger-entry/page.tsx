"use client";

import React, { useState, useCallback, useRef, useEffect } from "react";

type Account = { id: number; name: string; type: string; balance: number };

const PARTY_TYPES = [
  { value: "SUPPLIER", label: "SUPPLIER" },
  { value: "CUSTOMER", label: "CUSTOMER" },
  { value: "DEALER", label: "DEALER" },
] as const;

type Party = { id: string; name: string };

const inputBase =
  "w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200 focus:border-slate-300 transition-all";

const textareaBase =
  "w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200 focus:border-slate-300 transition-all resize-none";

export default function LedgerEntryPage() {
  const [partyType, setPartyType] = useState<"SUPPLIER" | "CUSTOMER" | "DEALER">("SUPPLIER");
  const [partySearch, setPartySearch] = useState("");
  const [selectedParty, setSelectedParty] = useState<Party | null>(null);
  const [results, setResults] = useState<Party[]>([]);
  const [loading, setLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [entryNature, setEntryNature] = useState<"debit" | "credit">("debit");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  const isSupplierPayment = partyType === "SUPPLIER" && entryNature === "credit";

  useEffect(() => {
    if (isSupplierPayment) {
      fetch("/api/accounts")
        .then((r) => r.json())
        .then((data) => setAccounts(Array.isArray(data) ? data : []))
        .catch(() => setAccounts([]));
    } else {
      setSelectedAccountId("");
    }
  }, [isSupplierPayment]);

  const fetchParties = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ type: partyType });
      if (partySearch.trim()) params.set("q", partySearch.trim());
      const res = await fetch(`/api/search-party?${params}`);
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setResults(Array.isArray(data) ? data : (data.results ?? []));
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [partyType, partySearch]);

  useEffect(() => {
    const t = setTimeout(fetchParties, 200);
    return () => clearTimeout(t);
  }, [fetchParties]);

  useEffect(() => {
    setSelectedParty(null);
    setPartySearch("");
    setResults([]);
  }, [partyType]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectParty = (party: Party) => {
    setSelectedParty(party);
    setPartySearch(party.name);
    setShowDropdown(false);
  };

  const amountNum = parseFloat(amount);
  const canSave =
    selectedParty !== null &&
    Number.isFinite(amountNum) &&
    amountNum > 0 &&
    !saving &&
    (!isSupplierPayment || (isSupplierPayment && selectedAccountId));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!selectedParty) {
      setError("Please select a party");
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setError("Please enter a valid amount greater than 0");
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        partyType,
        partyId: selectedParty.id,
        debit: entryNature === "debit" ? amountNum : 0,
        credit: entryNature === "credit" ? amountNum : 0,
        description: description.trim() || undefined,
      };
      if (isSupplierPayment && selectedAccountId) {
        payload.accountId = Number(selectedAccountId);
      }
      const res = await fetch("/api/universal-ledger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to save");
      setAmount("");
      setDescription("");
      setSelectedAccountId("");
      setToast("Entry Saved Successfully");
      setTimeout(() => setToast(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-start justify-center pt-8">
      {toast && (
        <div
          className="fixed top-4 right-4 z-50 px-4 py-3 rounded-lg bg-emerald-600 text-white text-sm font-medium shadow-lg"
          role="status"
        >
          {toast}
        </div>
      )}

      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-sm p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-6">
          Universal Ledger Entry
        </h2>

        <form onSubmit={handleSave} className="space-y-5">
          {/* Party Type Dropdown */}
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1.5">
              Party Type
            </label>
            <select
              value={partyType}
              onChange={(e) =>
                setPartyType(e.target.value as "SUPPLIER" | "CUSTOMER" | "DEALER")
              }
              className={inputBase}
            >
              {PARTY_TYPES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.value}
                </option>
              ))}
            </select>
          </div>

          {/* Search Party */}
          <div className="relative" ref={dropdownRef}>
            <label className="block text-sm font-medium text-slate-600 mb-1.5">
              Search Party
            </label>
            <input
              type="text"
              value={partySearch}
              onChange={(e) => {
                setPartySearch(e.target.value);
                setShowDropdown(true);
                setSelectedParty(null);
              }}
              onFocus={() => setShowDropdown(true)}
              placeholder={`Search ${partyType.toLowerCase()}...`}
              className={inputBase}
              autoComplete="off"
            />
            {showDropdown && (
              <div className="absolute z-10 mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-lg max-h-48 overflow-y-auto">
                {loading ? (
                  <div className="px-4 py-3 text-sm text-slate-500">
                    Loading...
                  </div>
                ) : results.length === 0 ? (
                  <div className="px-4 py-3 text-sm text-slate-500">
                    No {partyType.toLowerCase()}s found
                  </div>
                ) : (
                  results.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectParty(p)}
                      className="w-full text-left px-4 py-2.5 text-sm text-slate-800 hover:bg-slate-50 first:rounded-t-lg last:rounded-b-lg transition-colors"
                    >
                      {p.name}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Account (required for supplier payment) */}
          {isSupplierPayment && (
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1.5">
                Payment From Account <span className="text-rose-500">*</span>
              </label>
              <select
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                className={inputBase}
                required={isSupplierPayment}
              >
                <option value="">Select account</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.type}) — {a.balance.toFixed(2)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Entry Nature Toggle */}
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1.5">
              Entry Nature
            </label>
            <div className="flex rounded-lg border border-slate-200 p-1 bg-slate-50">
              <button
                type="button"
                onClick={() => setEntryNature("debit")}
                className={`flex-1 px-4 py-2.5 text-sm font-medium rounded-md transition-colors ${
                  entryNature === "debit"
                    ? "bg-rose-100 text-rose-800 border border-rose-200 shadow-sm"
                    : "text-slate-600 hover:text-slate-800 hover:bg-slate-100"
                }`}
              >
                Debit
              </button>
              <button
                type="button"
                onClick={() => setEntryNature("credit")}
                className={`flex-1 px-4 py-2.5 text-sm font-medium rounded-md transition-colors ${
                  entryNature === "credit"
                    ? "bg-emerald-100 text-emerald-800 border border-emerald-200 shadow-sm"
                    : "text-slate-600 hover:text-slate-800 hover:bg-slate-100"
                }`}
              >
                Credit
              </button>
            </div>
          </div>

          {/* Amount */}
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1.5">
              Amount
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className={inputBase}
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1.5">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Entry description"
              rows={3}
              className={textareaBase}
            />
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={!canSave}
            className="w-full px-4 py-2.5 text-sm font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </form>
      </div>
    </div>
  );
}
