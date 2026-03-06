"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type Variant = {
  id: number;
  modelName: string;
  systemStock: number;
  trackIMEI: boolean;
};

type ImeiItem = { id: number; imei: string | null; purchasePrice: number };

export default function AdminQuickAuditPage() {
  const [variants, setVariants] = useState<Variant[]>([]);
  const [selectedVariant, setSelectedVariant] = useState<Variant | null>(null);
  const [physicalCount, setPhysicalCount] = useState("");
  const [imeis, setImeis] = useState<ImeiItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/inventory-control/variants", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Forbidden"))))
      .then(setVariants)
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load");
        setVariants([]);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedVariant?.trackIMEI || !selectedVariant) {
      setImeis([]);
      return;
    }
    fetch(`/api/inventory-control/variants/${selectedVariant.id}/imeis`, {
      credentials: "include",
    })
      .then((r) => (r.ok ? r.json() : []))
      .then(setImeis)
      .catch(() => setImeis([]));
  }, [selectedVariant]);

  const sysStock = selectedVariant?.systemStock ?? 0;
  const physCount = parseInt(physicalCount, 10) || 0;
  const mismatch = physicalCount !== "" && physCount !== sysStock;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/inventory-control" className="text-sm text-slate-500 hover:text-slate-700 mb-1 inline-block">
          ← Inventory Control
        </Link>
        <h1 className="text-xl font-semibold text-slate-900">Admin Quick Audit</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Manually verify stock when staff is unavailable
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-medium text-slate-800 mb-4">Select Model</h2>
          {loading ? (
            <p className="text-slate-500">Loading…</p>
          ) : variants.length === 0 ? (
            <p className="text-slate-500">No new stock</p>
          ) : (
            <select
              className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
              value={selectedVariant?.id ?? ""}
              onChange={(e) => {
                const id = parseInt(e.target.value, 10);
                setSelectedVariant(variants.find((v) => v.id === id) ?? null);
                setPhysicalCount("");
              }}
            >
              <option value="">— Select model —</option>
              {variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.modelName} ({v.systemStock} in system)
                </option>
              ))}
            </select>
          )}

          {selectedVariant && (
            <div className="mt-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  System Stock Quantity
                </label>
                <p className="text-lg font-semibold text-slate-900">{selectedVariant.systemStock}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Physical Count
                </label>
                <input
                  type="number"
                  min={0}
                  className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
                  placeholder="Enter physical count"
                  value={physicalCount}
                  onChange={(e) => setPhysicalCount(e.target.value)}
                />
              </div>
              {mismatch && (
                <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
                  Mismatch detected: System has {sysStock}, you counted {physCount}.
                  {selectedVariant.trackIMEI && " IMEI list below for investigation."}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="font-medium text-slate-800 mb-4">IMEI List (for mismatch investigation)</h2>
          {!selectedVariant ? (
            <p className="text-slate-500">Select a model first</p>
          ) : !selectedVariant.trackIMEI ? (
            <p className="text-slate-500">This model does not track IMEI</p>
          ) : imeis.length === 0 ? (
            <p className="text-slate-500">No IMEI records</p>
          ) : (
            <div className="max-h-80 overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-slate-50">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium text-slate-600">IMEI</th>
                    <th className="text-right px-3 py-2 font-medium text-slate-600">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {imeis.map((item) => (
                    <tr key={item.id} className="border-b border-slate-100">
                      <td className="px-3 py-2 font-mono text-xs">{item.imei || "—"}</td>
                      <td className="px-3 py-2 text-right">
                        {item.purchasePrice.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
