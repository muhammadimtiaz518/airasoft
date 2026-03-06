"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type ExchangeItem = {
  id: number;
  model: string;
  imei: string | null;
  condition: string;
  value: number;
  status: string;
  createdAt: string;
  sale: { invoiceNo: string; date: string };
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

function formatDate(s: string): string {
  try {
    return new Date(s).toLocaleDateString("en-CA", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return s;
  }
}

export default function ExchangeStockPage() {
  const [items, setItems] = useState<ExchangeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [customers, setCustomers] = useState<{ id: number; name: string }[]>([]);
  const [resellModal, setResellModal] = useState<ExchangeItem | null>(null);
  const [resellPrice, setResellPrice] = useState("");
  const [resellCustomerId, setResellCustomerId] = useState("");
  const [reselling, setReselling] = useState(false);

  useEffect(() => {
    const q = statusFilter ? `?status=${statusFilter}` : "";
    fetch(`/api/exchange-items${q}`, { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setItems(Array.isArray(data) ? data : []))
      .finally(() => setLoading(false));
  }, [statusFilter]);

  useEffect(() => {
    fetch("/api/customers", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setCustomers(Array.isArray(data) ? data : []));
  }, []);

  const handleResell = async () => {
    if (!resellModal || !resellPrice || !resellCustomerId) return;
    const price = Number(resellPrice);
    if (price <= 0) return;
    setReselling(true);
    try {
      const res = await fetch(`/api/exchange-items/${resellModal.id}/resell`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          customerId: Number(resellCustomerId),
          salePrice: price,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setResellModal(null);
      setResellPrice("");
      setResellCustomerId("");
      setItems((prev) =>
        prev.map((i) => (i.id === resellModal.id ? { ...i, status: "RESOLD" } : i))
      );
      if (data?.id) window.open(`/sales/${data.id}`, "_blank");
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to resell");
    } finally {
      setReselling(false);
    }
  };

  const handleStatusChange = async (item: ExchangeItem, newStatus: string) => {
    if (!["REPAIRED", "DISCARDED"].includes(newStatus)) return;
    try {
      const res = await fetch(`/api/exchange-items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error("Failed");
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, status: newStatus } : i))
      );
    } catch {
      alert("Failed to update status");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <span className="text-slate-500">Loading…</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <Link href="/sales" className="text-sm font-medium text-slate-500 hover:text-slate-700">
            ← Sales
          </Link>
          <h1 className="text-xl font-bold text-slate-900 mt-1">Exchange Stock</h1>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-800"
        >
          <option value="">All Status</option>
          <option value="EXCHANGE_STOCK">In Stock</option>
          <option value="RESOLD">Resold</option>
          <option value="REPAIRED">Repaired</option>
          <option value="DISCARDED">Discarded</option>
        </select>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Model</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">IMEI</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Condition</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Value</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Status</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">From</th>
              <th className="w-32 px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                  No exchange items yet. Use POS exchange when selling.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                  <td className="px-4 py-3 font-medium text-slate-800">{item.model}</td>
                  <td className="px-4 py-3 font-mono text-slate-600">{item.imei ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-600">{item.condition}</td>
                  <td className="px-4 py-3 text-right font-semibold">
                    {formatCurrency(item.value)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                        item.status === "EXCHANGE_STOCK"
                          ? "bg-emerald-100 text-emerald-800"
                          : item.status === "RESOLD"
                          ? "bg-slate-100 text-slate-700"
                          : item.status === "REPAIRED"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {item.status.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600 text-xs">
                    {item.sale?.invoiceNo} ({formatDate(item.sale?.date ?? "")})
                  </td>
                  <td className="px-4 py-3">
                    {item.status === "EXCHANGE_STOCK" && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setResellModal(item);
                            setResellPrice(String(item.value));
                            setResellCustomerId(customers[0]?.id ? String(customers[0].id) : "");
                          }}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                        >
                          Resell
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(item, "REPAIRED")}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg border border-amber-200 text-amber-700 hover:bg-amber-50"
                        >
                          Repair
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(item, "DISCARDED")}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50"
                        >
                          Discard
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {resellModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-xl">
            <h2 className="text-lg font-bold text-slate-900 mb-4">Resell Exchange Phone</h2>
            <p className="text-sm text-slate-600 mb-4">
              {resellModal.model} {resellModal.imei && `(${resellModal.imei})`}
            </p>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Customer</label>
                <select
                  value={resellCustomerId}
                  onChange={(e) => setResellCustomerId(e.target.value)}
                  className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Sale Price</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={resellPrice}
                  onChange={(e) => setResellPrice(e.target.value)}
                  className="w-full px-4 py-2 rounded-lg border border-slate-200 bg-white"
                />
              </div>
            </div>
            <div className="flex gap-2 mt-6">
              <button
                type="button"
                onClick={() => setResellModal(null)}
                className="flex-1 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleResell}
                disabled={reselling || !resellPrice || !resellCustomerId}
                className="flex-1 py-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {reselling ? "Processing…" : "Create Sale"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
