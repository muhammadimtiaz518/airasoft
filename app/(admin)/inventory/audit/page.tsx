"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type AuditModel = {
  variantId: number;
  model: string;
  systemQty: number;
};

type ImeiItem = { id: number; imei: string | null };

const REASONS = [
  { value: "LOST", label: "Lost" },
  { value: "SALE_NOT_RECORDED", label: "Sale not recorded" },
  { value: "REPAIR", label: "Repair" },
  { value: "TRANSFER", label: "Transfer" },
  { value: "OTHER", label: "Other" },
] as const;

export default function StockAuditPage() {
  const [models, setModels] = useState<AuditModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [physicalQty, setPhysicalQty] = useState<Record<number, number>>({});
  const [expandedModel, setExpandedModel] = useState<AuditModel | null>(null);
  const [imeis, setImeis] = useState<ImeiItem[]>([]);
  const [imeiChecked, setImeiChecked] = useState<Record<number, boolean>>({});
  const [reason, setReason] = useState<string>("OTHER");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const showToast = useCallback((message: string, type: "success" | "error") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const fetchModels = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/audit/models", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setModels(data);
      const initial: Record<number, number> = {};
      data.forEach((m: AuditModel) => {
        initial[m.variantId] = m.systemQty;
      });
      setPhysicalQty(initial);
    } catch {
      setModels([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchModels();
  }, [fetchModels]);

  const fetchImeis = useCallback(async (m: AuditModel) => {
    setExpandedModel(m);
    try {
      const res = await fetch(
        `/api/inventory/imei-list?variantId=${m.variantId}`,
        { credentials: "include" }
      );
      if (!res.ok) throw new Error("Failed to fetch IMEIs");
      const data = await res.json();
      const list = data.imeis ?? [];
      setImeis(list);
      const checked: Record<number, boolean> = {};
      list.forEach((i: ImeiItem) => {
        checked[i.id] = true; // All checked by default; staff unchecks missing
      });
      setImeiChecked(checked);
    } catch {
      setImeis([]);
      setImeiChecked({});
    }
  }, []);

  const toggleImei = useCallback((id: number) => {
    setImeiChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const missingImeis = imeis
    .filter((i) => !imeiChecked[i.id])
    .map((i) => i.imei)
    .filter((imei): imei is string => imei != null && imei !== "");

  const handleSave = useCallback(async () => {
    if (!expandedModel) return;
    const phys = physicalQty[expandedModel.variantId] ?? 0;
    const sys = expandedModel.systemQty;
    if (phys > sys) {
      showToast("Physical quantity cannot exceed system quantity.", "error");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/audit/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          model: expandedModel.model,
          variantId: expandedModel.variantId,
          systemQty: sys,
          physicalQty: phys,
          missingIMEIs: missingImeis,
          reason,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed to save");
      }
      showToast("Audit saved successfully", "success");
      setExpandedModel(null);
      setImeis([]);
      fetchModels();
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Failed to save", "error");
    } finally {
      setSaving(false);
    }
  }, [expandedModel, physicalQty, missingImeis, reason, showToast, fetchModels]);

  if (loading) {
    return (
      <div className="p-6">
        <div className="h-6 w-48 rounded bg-slate-200 animate-pulse" />
        <div className="mt-4 h-64 rounded bg-slate-100 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div>
        <Link href="/inventory" className="text-sm text-slate-500 hover:text-slate-700">
          ← Inventory
        </Link>
        <h1 className="text-xl font-bold text-slate-900">Stock Audit</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Compare system inventory with physical stock. Uncheck IMEIs that are missing.
        </p>
      </div>

      {toast && (
        <div
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            toast.type === "success" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
          }`}
        >
          {toast.message}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-4 py-3 font-medium text-slate-600">Model</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">System Quantity</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Physical Quantity</th>
              <th className="w-24" />
            </tr>
          </thead>
          <tbody>
            {models.map((m) => {
              const phys = physicalQty[m.variantId] ?? m.systemQty;
              const hasMismatch = phys < m.systemQty;
              return (
                <React.Fragment key={m.variantId}>
                  <tr className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-800">{m.model}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{m.systemQty}</td>
                    <td className="px-4 py-3 text-right">
                      <input
                        type="number"
                        min={0}
                        value={phys}
                        onChange={(e) =>
                          setPhysicalQty((prev) => ({
                            ...prev,
                            [m.variantId]: Math.max(0, parseInt(e.target.value, 10) || 0),
                          }))
                        }
                        className="w-20 px-2 py-1 text-right rounded border border-slate-200"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => fetchImeis(m)}
                        className="px-3 py-1.5 text-sm rounded-lg bg-slate-900 text-white hover:bg-slate-800"
                      >
                        Verify IMEIs
                      </button>
                    </td>
                  </tr>
                  {expandedModel?.variantId === m.variantId && (
                    <tr className="bg-slate-50">
                      <td colSpan={4} className="px-4 py-4">
                        {hasMismatch && (
                          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-800">
                            Missing phones detected
                          </div>
                        )}
                        <div className="mb-4">
                          <p className="text-xs font-medium text-slate-600 mb-2">
                            IMEI Verification — Uncheck phones that are physically missing:
                          </p>
                          <div className="max-h-48 overflow-y-auto rounded border border-slate-200 bg-white p-3 space-y-2">
                            {imeis.length === 0 ? (
                              <p className="text-slate-500 text-sm">No IMEIs in stock</p>
                            ) : (
                              imeis.map((i) => (
                                <label
                                  key={i.id}
                                  className="flex items-center gap-2 cursor-pointer hover:bg-slate-50 p-1 rounded"
                                >
                                  <input
                                    type="checkbox"
                                    checked={imeiChecked[i.id] ?? true}
                                    onChange={() => toggleImei(i.id)}
                                    className="rounded border-slate-300"
                                  />
                                  <span className="font-mono text-sm">{i.imei ?? "—"}</span>
                                </label>
                              ))
                            )}
                          </div>
                        </div>
                        <div className="mb-4">
                          <label className="block text-xs font-medium text-slate-600 mb-1">
                            Missing Reason
                          </label>
                          <select
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            className="px-3 py-2 text-sm rounded-lg border border-slate-200 w-full max-w-xs"
                          >
                            {REASONS.map((r) => (
                              <option key={r.value} value={r.value}>
                                {r.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={handleSave}
                            disabled={saving}
                            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
                          >
                            {saving ? "Saving…" : "Save Audit"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setExpandedModel(null)}
                            className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm hover:bg-slate-50"
                          >
                            Cancel
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
        {models.length === 0 && (
          <div className="p-8 text-center text-slate-500">No inventory items in stock.</div>
        )}
      </div>

      <div className="flex gap-2">
        <Link
          href="/reports/audit"
          className="text-sm font-medium text-slate-600 hover:text-slate-800"
        >
          View Audit Report →
        </Link>
      </div>
    </div>
  );
}
