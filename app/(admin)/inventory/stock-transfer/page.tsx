"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type Shop = { id: number; name: string };
type Transfer = {
  id: number;
  fromShopId: number;
  toShopId: number;
  status: string;
  createdAt: string;
  fromShop: { name: string };
  toShop: { name: string };
  lines: { inventoryItemId: number | null; accessoryProductId: number | null; quantity: number }[];
};

export default function StockTransferPage() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [fromShopId, setFromShopId] = useState("");
  const [toShopId, setToShopId] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/shops", { credentials: "include" }).then((r) => (r.ok ? r.json() : [])),
      fetch("/api/stock-transfer", { credentials: "include" }).then((r) => (r.ok ? r.json() : [])),
    ]).then(([s, t]) => {
      setShops(Array.isArray(s) ? s : []);
      setTransfers(Array.isArray(t) ? t : []);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromShopId || !toShopId || fromShopId === toShopId) {
      setError("Select different From and To shops");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/stock-transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          fromShopId: Number(fromShopId),
          toShopId: Number(toShopId),
          lines: [],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setFromShopId("");
      setToShopId("");
      setTransfers((prev) => [data, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create transfer");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="p-6">Loading…</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/inventory" className="text-sm text-slate-500 hover:text-slate-700">
          ← Inventory
        </Link>
        <h1 className="text-xl font-bold text-slate-900">Stock Transfer</h1>
        <p className="text-sm text-slate-600 mt-1">Transfer products between shops</p>
      </div>

      <form onSubmit={handleCreate} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <h2 className="font-medium text-slate-800">New Transfer</h2>
        {error && (
          <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">From Shop</label>
            <select
              value={fromShopId}
              onChange={(e) => setFromShopId(e.target.value)}
              className="w-full px-4 py-2 rounded-lg border border-slate-200"
              required
            >
              <option value="">— Select —</option>
              {shops.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">To Shop</label>
            <select
              value={toShopId}
              onChange={(e) => setToShopId(e.target.value)}
              className="w-full px-4 py-2 rounded-lg border border-slate-200"
              required
            >
              <option value="">— Select —</option>
              {shops.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
        </div>
        <p className="text-xs text-slate-500">
          Create a transfer request. Product lines can be added via API. Full product picker coming soon.
        </p>
        <button
          type="submit"
          disabled={submitting || !fromShopId || !toShopId || fromShopId === toShopId}
          className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
        >
          {submitting ? "Creating…" : "Create Transfer"}
        </button>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <h2 className="px-4 py-3 font-medium text-slate-800 border-b border-slate-200">Recent Transfers</h2>
        <table className="w-full text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="text-left px-4 py-2 font-medium text-slate-700">From</th>
              <th className="text-left px-4 py-2 font-medium text-slate-700">To</th>
              <th className="text-left px-4 py-2 font-medium text-slate-700">Status</th>
              <th className="text-left px-4 py-2 font-medium text-slate-700">Date</th>
            </tr>
          </thead>
          <tbody>
            {transfers.map((t) => (
              <tr key={t.id} className="border-b border-slate-100">
                <td className="px-4 py-3">{t.fromShop.name}</td>
                <td className="px-4 py-3">{t.toShop.name}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 text-xs rounded ${
                    t.status === "COMPLETED" ? "bg-emerald-100 text-emerald-800" :
                    t.status === "CANCELLED" ? "bg-slate-100 text-slate-600" :
                    "bg-amber-100 text-amber-800"
                  }`}>
                    {t.status}
                  </span>
                </td>
                <td className="px-4 py-3">{new Date(t.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {transfers.length === 0 && (
          <div className="p-8 text-center text-slate-500">No transfers yet</div>
        )}
      </div>
    </div>
  );
}
