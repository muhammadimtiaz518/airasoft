"use client";

import React, { useState, useCallback, useRef, useEffect } from "react";

const PARTY_TYPES = [
  { value: "SUPPLIER", label: "SUPPLIER" },
  { value: "CUSTOMER", label: "CUSTOMER" },
  { value: "DEALER", label: "DEALER" },
] as const;

type Party = { id: string; name: string };

type LedgerEntry = {
  id: string;
  partyType: string;
  partyId: string;
  type: string;
  description: string | null;
  debit: number;
  credit: number;
  balance: number;
  reversalOfId: string | null;
  createdAt: string;
  updatedAt: string;
};

const inputBase =
  "w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200 focus:border-slate-300 transition-all";

const textareaBase =
  "w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200 focus:border-slate-300 transition-all resize-none";

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-CA", {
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

export default function LedgerViewPage() {
  const [partyType, setPartyType] = useState<"SUPPLIER" | "CUSTOMER" | "DEALER">("SUPPLIER");
  const [partySearch, setPartySearch] = useState("");
  const [selectedParty, setSelectedParty] = useState<Party | null>(null);
  const [results, setResults] = useState<Party[]>([]);
  const [loading, setLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [entriesLoading, setEntriesLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editModal, setEditModal] = useState<LedgerEntry | null>(null);
  const [editDebit, setEditDebit] = useState("");
  const [editCredit, setEditCredit] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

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

  const handleLoad = useCallback(async () => {
    if (!selectedParty) return;
    setEntriesLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        partyType,
        partyId: selectedParty.id,
      });
      const res = await fetch(`/api/universal-ledger?${params}`);
      if (!res.ok) throw new Error("Failed to fetch ledger");
      const data = await res.json();
      setEntries(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load ledger");
      setEntries([]);
    } finally {
      setEntriesLoading(false);
    }
  }, [partyType, selectedParty]);

  const openEditModal = (entry: LedgerEntry) => {
    setEditModal(entry);
    setEditDebit(entry.debit > 0 ? String(entry.debit) : "");
    setEditCredit(entry.credit > 0 ? String(entry.credit) : "");
    setEditDescription(entry.description ?? "");
  };

  const closeEditModal = () => {
    setEditModal(null);
    setEditDebit("");
    setEditCredit("");
    setEditDescription("");
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModal) return;
    const debit = parseFloat(editDebit) || 0;
    const credit = parseFloat(editCredit) || 0;
    if (debit <= 0 && credit <= 0) {
      setError("Either debit or credit must be greater than 0");
      return;
    }
    if (debit > 0 && credit > 0) {
      setError("Enter either debit or credit, not both");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/universal-ledger/${editModal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          debit,
          credit,
          description: editDescription.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to update");
      closeEditModal();
      handleLoad();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update");
    } finally {
      setSaving(false);
    }
  };

  const handleReverse = async (id: string) => {
    if (!confirm("Create a reversal entry? This will add a new entry that offsets the original. The original will remain.")) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/ledger/reverse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entryId: id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to reverse");
      handleLoad();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reverse");
    } finally {
      setSaving(false);
    }
  };

  // IDs of entries that have been reversed (another entry has reversalOfId = this id)
  const reversedEntryIds = React.useMemo(() => {
    const set = new Set<string>();
    for (const e of entries) {
      if (e.reversalOfId) set.add(e.reversalOfId);
    }
    return set;
  }, [entries]);

  // Auto-calculate running balance from entries (no manual storage)
  const entriesWithBalance = React.useMemo(() => {
    let balance = 0;
    return entries.map((e) => {
      balance = balance + e.debit - e.credit;
      return {
        ...e,
        runningBalance: balance,
        isReversed: reversedEntryIds.has(e.id),
        isReversalEntry: !!e.reversalOfId,
      };
    });
  }, [entries, reversedEntryIds]);

  const closingBalance =
    entriesWithBalance.length > 0
      ? entriesWithBalance[entriesWithBalance.length - 1].runningBalance
      : 0;

  return (
    <div className="space-y-6">
      {/* Top Filters */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-4">
          Ledger View
        </h2>
        <div className="flex flex-wrap gap-4 items-end">
          <div className="w-40">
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
          <div className="flex-1 min-w-[200px] max-w-sm relative" ref={dropdownRef}>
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
                  <div className="px-4 py-3 text-sm text-slate-500">Loading...</div>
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
          <button
            type="button"
            onClick={handleLoad}
            disabled={!selectedParty || entriesLoading}
            className="px-4 py-2.5 text-sm font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {entriesLoading ? "Loading..." : "Load"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto max-h-[calc(100vh-380px)]">
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10 bg-slate-50 border-b-2 border-slate-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-slate-600 whitespace-nowrap">
                  Date
                </th>
                <th className="text-left px-4 py-3 font-medium text-slate-600 whitespace-nowrap">
                  Type
                </th>
                <th className="text-left px-4 py-3 font-medium text-slate-600 whitespace-nowrap">
                  Description
                </th>
                <th className="text-right px-4 py-3 font-medium text-slate-600 whitespace-nowrap">
                  Debit
                </th>
                <th className="text-right px-4 py-3 font-medium text-slate-600 whitespace-nowrap">
                  Credit
                </th>
                <th className="text-right px-4 py-3 font-medium text-slate-600 whitespace-nowrap">
                  Running Balance
                </th>
                <th className="text-center px-4 py-3 font-medium text-slate-600 whitespace-nowrap w-28">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {entriesLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                    Loading...
                  </td>
                </tr>
              ) : entriesWithBalance.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                    {selectedParty
                      ? "No ledger entries yet."
                      : "Select a party and click Load."}
                  </td>
                </tr>
              ) : (
                entriesWithBalance.map((entry) => (
                  <tr
                    key={entry.id}
                    className={`border-b border-slate-100 hover:bg-slate-50/50 ${
                      entry.isReversed ? "bg-amber-50/50" : ""
                    } ${entry.isReversalEntry ? "bg-slate-100/50" : ""}`}
                  >
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {formatDate(entry.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      <span className={entry.isReversalEntry ? "italic" : ""}>
                        {entry.type}
                        {entry.isReversalEntry && (
                          <span className="ml-1 text-xs text-slate-500">
                            (Reversal)
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-800">
                      {entry.description ?? "-"}
                      {entry.description === "Opening Balance" && (
                        <span className="ml-1.5 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-sky-100 text-sky-800">
                          Opening Balance
                        </span>
                      )}
                      {(entry.isReversed || (entry.description?.includes("Reversal") ?? false)) && (
                        <span className="ml-1.5 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-800">
                          Reversed
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {entry.debit > 0 ? (
                        <span className="text-rose-600 font-medium">
                          {formatCurrency(entry.debit)}
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {entry.credit > 0 ? (
                        <span className="text-emerald-600 font-medium">
                          {formatCurrency(entry.credit)}
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-800 whitespace-nowrap">
                      {formatCurrency(entry.runningBalance)}
                    </td>
                    <td className="px-4 py-3 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(entry)}
                          disabled={saving || entry.isReversed}
                          className="text-xs font-medium text-slate-600 hover:text-slate-800 hover:underline disabled:opacity-50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReverse(entry.id)}
                          disabled={saving || entry.isReversed || entry.isReversalEntry}
                          className="text-xs font-medium text-amber-600 hover:text-amber-700 hover:underline disabled:opacity-50"
                        >
                          Reverse
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {entriesWithBalance.length > 0 && (
          <div className="px-4 py-4 bg-slate-50 border-t-2 border-slate-200">
            <div className="flex justify-end">
              <span className="text-sm font-semibold text-slate-800">
                Closing Balance: {formatCurrency(closingBalance)}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/30"
            onClick={closeEditModal}
            aria-hidden="true"
          />
          <div
            className="relative w-full max-w-md rounded-xl bg-white shadow-xl border border-slate-200 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-slate-900 mb-4">
              Edit Entry
            </h3>
            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1.5">
                  Debit
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editDebit}
                  onChange={(e) => setEditDebit(e.target.value)}
                  placeholder="0.00"
                  className={inputBase}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1.5">
                  Credit
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editCredit}
                  onChange={(e) => setEditCredit(e.target.value)}
                  placeholder="0.00"
                  className={inputBase}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1.5">
                  Description
                </label>
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="Entry description"
                  rows={3}
                  className={textareaBase}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeEditModal}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 transition-colors"
                >
                  {saving ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
