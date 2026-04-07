"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type SubscriptionRow = {
  id: number;
  name: string;
  ownerName: string;
  subscriptionStartDate: string | null;
  subscriptionEndDate: string | null;
  subscriptionStatus: string;
  isActive: boolean;
  daysRemaining: number | null;
  warning: boolean;
};

const DURATION_OPTIONS = [
  { value: "MONTH_1", label: "1 Month" },
  { value: "MONTHS_3", label: "3 Months" },
  { value: "MONTHS_6", label: "6 Months" },
  { value: "YEAR_1", label: "1 Year" },
  { value: "YEARS_2", label: "2 Years" },
  { value: "LIFETIME", label: "Lifetime" },
];

const inputBase =
  "w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-200";

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "Lifetime";
  try {
    return new Date(dateStr).toLocaleDateString("en-CA", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return String(dateStr);
  }
}

export default function AdminSubscriptionsPage() {
  const [rows, setRows] = useState<SubscriptionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [assignModal, setAssignModal] = useState<{ shopId: number; shopName: string } | null>(null);
  const [assignDuration, setAssignDuration] = useState("YEAR_1");
  const [assignStart, setAssignStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [assignEnd, setAssignEnd] = useState("");
  const [assignLifetime, setAssignLifetime] = useState(false);
  const [assigning, setAssigning] = useState(false);

  const [extendModal, setExtendModal] = useState<{ shopId: number; shopName: string; currentEnd: string | null } | null>(null);
  const [extendNewEnd, setExtendNewEnd] = useState("");
  const [extendAddDays, setExtendAddDays] = useState("");
  const [extending, setExtending] = useState(false);

  const [renewModal, setRenewModal] = useState<{ shopId: number; shopName: string } | null>(null);
  const [renewDuration, setRenewDuration] = useState("YEAR_1");
  const [renewStart, setRenewStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [renewing, setRenewing] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const subsRes = await fetch("/api/admin/subscriptions", { credentials: "include" });
      if (subsRes.status === 403) {
        setError("Admin access required");
        setRows([]);
        return;
      }
      if (!subsRes.ok) throw new Error("Failed to fetch subscriptions");
      const subsData = await subsRes.json();
      setRows(Array.isArray(subsData) ? subsData : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignModal) return;
    setAssigning(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/subscriptions/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          shopId: assignModal.shopId,
          durationType: assignLifetime ? "LIFETIME" : assignDuration,
          startDate: assignStart,
          endDate: assignLifetime ? null : (assignEnd || undefined),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to assign");
        return;
      }
      setAssignModal(null);
      setAssignDuration("YEAR_1");
      setAssignEnd("");
      setAssignLifetime(false);
      fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to assign");
    } finally {
      setAssigning(false);
    }
  };

  const handleExtend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extendModal) return;
    setExtending(true);
    setError(null);
    try {
      const body: { shopId: number; newEndDate?: string; addDays?: number } = { shopId: extendModal.shopId };
      if (extendNewEnd) body.newEndDate = extendNewEnd;
      else if (extendAddDays) body.addDays = parseInt(extendAddDays, 10);
      else {
        setError("Enter new end date or days to add");
        setExtending(false);
        return;
      }
      const res = await fetch("/api/admin/subscriptions/extend", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to extend");
        return;
      }
      setExtendModal(null);
      fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to extend");
    } finally {
      setExtending(false);
    }
  };

  const handleRenew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewModal) return;
    setRenewing(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/subscriptions/renew", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          shopId: renewModal.shopId,
          durationType: renewDuration,
          startDate: renewStart,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to renew");
        return;
      }
      setRenewModal(null);
      fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to renew");
    } finally {
      setRenewing(false);
    }
  };

  const handleToggleActive = async (shopId: number, current: boolean) => {
    try {
      const res = await fetch(`/api/admin/shops/${shopId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ isActive: !current }),
      });
      if (res.ok) fetchData();
      else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Failed to update shop");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[200px]">
        <span className="text-slate-500">Loading subscriptions…</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-semibold text-slate-900">Subscriptions</h2>
        <Link
          href="/admin/shops"
          className="text-sm text-slate-600 hover:text-slate-900"
        >
          Create shop →
        </Link>
      </div>

      {error && (
        <div className="rounded-lg px-4 py-3 bg-rose-50 text-rose-700 text-sm">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Shop Name</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Owner</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Start Date</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Expiry Date</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Status</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No shops yet. Create shops from Admin → Shops.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                  <td className="px-4 py-3 font-medium text-slate-900">{r.name}</td>
                  <td className="px-4 py-3 text-slate-600">{r.ownerName}</td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(r.subscriptionStartDate)}</td>
                  <td className="px-4 py-3">
                    {r.subscriptionEndDate ? (
                      <span className={r.warning ? "text-amber-600 font-medium" : ""}>
                        {formatDate(r.subscriptionEndDate)}
                        {r.warning && (
                          <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-800">
                            Expires soon
                          </span>
                        )}
                      </span>
                    ) : (
                      "Lifetime"
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                        r.subscriptionStatus === "ACTIVE"
                          ? "bg-emerald-100 text-emerald-700"
                          : r.subscriptionStatus === "EXPIRED"
                            ? "bg-rose-100 text-rose-700"
                            : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {r.subscriptionStatus}
                    </span>
                    {!r.isActive && (
                      <span className="ml-1 inline-flex px-2 py-0.5 rounded text-xs font-medium bg-slate-200 text-slate-600">
                        Shop inactive
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() =>
                        setAssignModal({ shopId: r.id, shopName: r.name })
                      }
                      className="px-2 py-1 text-slate-600 hover:bg-slate-100 rounded font-medium mr-1"
                    >
                      Assign
                    </button>
                    <button
                      onClick={() =>
                        setExtendModal({
                          shopId: r.id,
                          shopName: r.name,
                          currentEnd: r.subscriptionEndDate,
                        })
                      }
                      className="px-2 py-1 text-slate-600 hover:bg-slate-100 rounded font-medium mr-1"
                    >
                      Extend
                    </button>
                    <button
                      onClick={() => setRenewModal({ shopId: r.id, shopName: r.name })}
                      className="px-2 py-1 text-slate-600 hover:bg-slate-100 rounded font-medium mr-1"
                    >
                      Renew
                    </button>
                    <button
                      onClick={() => handleToggleActive(r.id, r.isActive)}
                      className={`px-2 py-1 rounded font-medium ${
                        r.isActive ? "text-amber-600 hover:bg-amber-50" : "text-emerald-600 hover:bg-emerald-50"
                      }`}
                    >
                      {r.isActive ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Assign modal */}
      {assignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-lg max-w-md w-full p-6">
            <h3 className="text-lg font-medium text-slate-900 mb-4">
              Set subscription for {assignModal.shopName}
            </h3>
            <form onSubmit={handleAssign} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Duration</label>
                <select
                  value={assignDuration}
                  onChange={(e) => setAssignDuration(e.target.value)}
                  className={inputBase}
                  disabled={assignLifetime}
                >
                  {DURATION_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Start date</label>
                <input
                  type="date"
                  value={assignStart}
                  onChange={(e) => setAssignStart(e.target.value)}
                  className={inputBase}
                />
              </div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={assignLifetime}
                  onChange={(e) => setAssignLifetime(e.target.checked)}
                  className="rounded"
                />
                <span className="text-sm">Lifetime (no expiry)</span>
              </label>
              {!assignLifetime && (
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">End date (optional)</label>
                  <input
                    type="date"
                    value={assignEnd}
                    onChange={(e) => setAssignEnd(e.target.value)}
                    className={inputBase}
                  />
                </div>
              )}
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={assigning}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {assigning ? "Assigning…" : "Assign"}
                </button>
                <button
                  type="button"
                  onClick={() => setAssignModal(null)}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Extend modal */}
      {extendModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-lg max-w-md w-full p-6">
            <h3 className="text-lg font-medium text-slate-900 mb-4">
              Extend subscription – {extendModal.shopName}
            </h3>
            {extendModal.currentEnd && (
              <p className="text-sm text-slate-600 mb-4">
                Current end: {formatDate(extendModal.currentEnd)}
              </p>
            )}
            <form onSubmit={handleExtend} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">New end date</label>
                <input
                  type="date"
                  value={extendNewEnd}
                  onChange={(e) => setExtendNewEnd(e.target.value)}
                  className={inputBase}
                />
              </div>
              <p className="text-xs text-slate-500">— or add days —</p>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Add days</label>
                <input
                  type="number"
                  min={1}
                  value={extendAddDays}
                  onChange={(e) => {
                    setExtendAddDays(e.target.value);
                    if (e.target.value) setExtendNewEnd("");
                  }}
                  placeholder="e.g. 30"
                  className={inputBase}
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={extending}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {extending ? "Extending…" : "Extend"}
                </button>
                <button
                  type="button"
                  onClick={() => setExtendModal(null)}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Renew modal */}
      {renewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-lg max-w-md w-full p-6">
            <h3 className="text-lg font-medium text-slate-900 mb-4">
              Renew subscription – {renewModal.shopName}
            </h3>
            <form onSubmit={handleRenew} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Duration</label>
                <select
                  value={renewDuration}
                  onChange={(e) => setRenewDuration(e.target.value)}
                  className={inputBase}
                >
                  {DURATION_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">New start date</label>
                <input
                  type="date"
                  value={renewStart}
                  onChange={(e) => setRenewStart(e.target.value)}
                  className={inputBase}
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={renewing}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {renewing ? "Renewing…" : "Renew"}
                </button>
                <button
                  type="button"
                  onClick={() => setRenewModal(null)}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Link href="/admin/shops" className="text-sm text-slate-600 hover:text-slate-900">
        ← Back to Shops
      </Link>
    </div>
  );
}
