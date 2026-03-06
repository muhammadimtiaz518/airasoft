"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type AccountingPeriod = {
  id: number;
  startDate: string;
  endDate: string;
  isLocked: boolean;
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
    });
  } catch {
    return dateStr;
  }
}

export default function AdminPeriodPage() {
  const [periods, setPeriods] = useState<AccountingPeriod[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [creating, setCreating] = useState(false);

  const [togglingId, setTogglingId] = useState<number | null>(null);

  const fetchPeriods = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/accounting-periods");
      if (!res.ok) throw new Error("Failed to fetch periods");
      const data = await res.json();
      setPeriods(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load periods");
      setPeriods([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPeriods();
  }, [fetchPeriods]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate || !endDate) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/accounting-periods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startDate, endDate }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create");
      setStartDate("");
      setEndDate("");
      fetchPeriods();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create period");
    } finally {
      setCreating(false);
    }
  };

  const handleToggleLock = async (period: AccountingPeriod) => {
    setTogglingId(period.id);
    setError(null);
    try {
      const res = await fetch(`/api/accounting-periods/${period.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isLocked: !period.isLocked }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to update");
      fetchPeriods();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update");
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/settings"
          className="text-sm font-medium text-slate-500 hover:text-slate-700 mb-1 inline-block"
        >
          ← Settings
        </Link>
        <h1 className="text-xl font-semibold text-slate-900">
          Accounting Periods
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Create and lock periods to prevent editing or reversing ledger entries.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Create period */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-sm font-semibold text-slate-800 mb-4">
          Create Period
        </h2>
        <form onSubmit={handleCreate} className="flex flex-wrap items-end gap-4">
          <div className="min-w-[140px]">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={inputBase}
              required
            />
          </div>
          <div className="min-w-[140px]">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              End Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className={inputBase}
              required
            />
          </div>
          <button
            type="submit"
            disabled={creating || !startDate || !endDate}
            className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {creating ? "Creating…" : "Create Period"}
          </button>
        </form>
      </div>

      {/* Periods list */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-4 py-3 font-medium text-slate-600">
                Start
              </th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">
                End
              </th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">
                Status
              </th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                  Loading…
                </td>
              </tr>
            ) : periods.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                  No accounting periods yet. Create one above.
                </td>
              </tr>
            ) : (
              periods.map((period) => (
                <tr
                  key={period.id}
                  className="border-b border-slate-100 hover:bg-slate-50/50"
                >
                  <td className="px-4 py-3 text-slate-800">
                    {formatDate(period.startDate)}
                  </td>
                  <td className="px-4 py-3 text-slate-800">
                    {formatDate(period.endDate)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                        period.isLocked
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {period.isLocked ? "Locked" : "Open"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleToggleLock(period)}
                      disabled={togglingId === period.id}
                      className={`text-xs font-medium px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50 ${
                        period.isLocked
                          ? "bg-slate-100 text-slate-700 hover:bg-slate-200"
                          : "bg-amber-100 text-amber-800 hover:bg-amber-200"
                      }`}
                    >
                      {togglingId === period.id
                        ? "…"
                        : period.isLocked
                          ? "Unlock"
                          : "Lock"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
