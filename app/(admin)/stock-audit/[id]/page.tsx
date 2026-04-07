"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

type VariantRow = {
  id: number;
  sku: string;
  productName: string;
  systemStock: number;
  physicalStock: number | null;
  mismatchDetected: boolean;
  status: string;
  auditItemId: number | null;
  trackIMEI: boolean;
};

type UsedModelRow = {
  brand: string;
  model: string;
  label: string;
  systemStock: number;
  physicalStock: number | null;
  mismatchDetected: boolean;
  status: string;
  auditItemId: number | null;
};

type ImeiItem = { id: number; imei: string | null; purchasePrice?: number };

const MISSING_REASONS = [
  { value: "LOST", label: "Lost" },
  { value: "SOLD_NOT_INVOICED", label: "Sold but not invoiced" },
  { value: "DAMAGED", label: "Damaged" },
  { value: "TRANSFERRED", label: "Transferred" },
  { value: "DATA_ERROR", label: "Data error" },
];

const inputBase =
  "w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-300";

export default function StockAuditPerformPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params.id);
  const [task, setTask] = useState<{
    id: number;
    auditType: string;
    date: string;
    status: string;
    staff: { name: string | null; username: string };
  } | null>(null);
  const [variants, setVariants] = useState<VariantRow[]>([]);
  const [usedModels, setUsedModels] = useState<UsedModelRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<VariantRow | null>(null);
  const [selectedUsed, setSelectedUsed] = useState<UsedModelRow | null>(null);
  const [physicalStock, setPhysicalStock] = useState("");
  const [imeis, setImeis] = useState<ImeiItem[]>([]);
  const [loadingImeis, setLoadingImeis] = useState(false);
  const [reportImei, setReportImei] = useState("");
  const [reportReason, setReportReason] = useState("LOST");
  const [reporting, setReporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [completing, setCompleting] = useState(false);

  const isNewStock = task?.auditType === "NEW_STOCK" || task?.auditType === "FULL_STOCK";
  const isUsedStock = task?.auditType === "USED_STOCK" || task?.auditType === "FULL_STOCK";

  const fetchTask = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/stock-audit/${id}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setTask(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
      setTask(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  const fetchVariants = useCallback(async () => {
    if (!id || !isNewStock) return;
    try {
      const res = await fetch(`/api/stock-audit/${id}/variants`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch variants");
      const data = await res.json();
      setVariants(Array.isArray(data) ? data : []);
    } catch {
      setVariants([]);
    }
  }, [id, isNewStock]);

  const fetchUsedModels = useCallback(async () => {
    if (!id || !isUsedStock) return;
    try {
      const res = await fetch(`/api/stock-audit/${id}/used-models`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setUsedModels(Array.isArray(data) ? data : []);
    } catch {
      setUsedModels([]);
    }
  }, [id, isUsedStock]);

  useEffect(() => {
    fetchTask();
  }, [fetchTask]);

  useEffect(() => {
    if (task) {
      fetchVariants();
      fetchUsedModels();
    }
  }, [task, fetchVariants, fetchUsedModels]);

  // Global search: when IMEI scanned from header, select matching variant/used model for verification
  useEffect(() => {
    const handler = (e: Event) => {
      const d = (e as CustomEvent<{ imei: string; variantId?: number; brand?: string; model?: string }>).detail;
      if (!d?.imei) return;
      if (d.variantId != null) {
        const v = variants.find((x) => x.id === d.variantId);
        if (v) {
          setSelectedVariant(v);
          setSelectedUsed(null);
        }
      } else if (d.brand && d.model) {
        const u = usedModels.find((x) => x.brand === d.brand && x.model === d.model);
        if (u) {
          setSelectedUsed(u);
          setSelectedVariant(null);
        }
      }
    };
    window.addEventListener("audit-scan-imei", handler);
    return () => window.removeEventListener("audit-scan-imei", handler);
  }, [variants, usedModels]);

  const fetchImeis = useCallback(async () => {
    if (!id) return;
    if (selectedVariant) {
      setLoadingImeis(true);
      try {
        const res = await fetch(`/api/stock-audit/${id}/variants/${selectedVariant.id}/imeis`, {
          credentials: "include",
        });
        if (res.ok) {
          const data = await res.json();
          setImeis(Array.isArray(data) ? data : []);
        } else {
          setImeis([]);
        }
      } catch {
        setImeis([]);
      } finally {
        setLoadingImeis(false);
      }
    } else if (selectedUsed) {
      setLoadingImeis(true);
      try {
        const res = await fetch(
          `/api/stock-audit/${id}/used-models/imeis?brand=${encodeURIComponent(selectedUsed.brand)}&model=${encodeURIComponent(selectedUsed.model)}`,
          { credentials: "include" }
        );
        if (res.ok) {
          const data = await res.json();
          setImeis(Array.isArray(data) ? data.map((p: { imei: string }) => ({ id: 0, imei: p.imei })) : []);
        } else {
          setImeis([]);
        }
      } catch {
        setImeis([]);
      } finally {
        setLoadingImeis(false);
      }
    } else {
      setImeis([]);
    }
  }, [id, selectedVariant, selectedUsed]);

  useEffect(() => {
    fetchImeis();
  }, [fetchImeis]);

  const handleSavePhysical = async () => {
    if (!id || (physicalStock === "" && !selectedVariant && !selectedUsed)) return;
    setSaving(true);
    setError(null);
    try {
      const body = selectedVariant
        ? { variantId: selectedVariant.id, physicalStock: physicalStock === "" ? null : parseInt(physicalStock, 10) }
        : selectedUsed
          ? {
              usedPhoneBrand: selectedUsed.brand,
              usedPhoneModel: selectedUsed.model,
              physicalStock: physicalStock === "" ? null : parseInt(physicalStock, 10),
            }
          : null;
      if (!body) return;
      const res = await fetch(`/api/stock-audit/${id}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error ?? "Failed to save");
      }
      const updated = await res.json();
      if (selectedVariant) {
        const updatedV = {
          ...selectedVariant,
          physicalStock: updated.physicalStock,
          mismatchDetected: updated.mismatchDetected,
          status: updated.status,
          auditItemId: updated.id,
        };
        setSelectedVariant(updatedV);
        setVariants((prev) =>
          prev.map((v) => (v.id === selectedVariant.id ? updatedV : v))
        );
      } else if (selectedUsed) {
        const updatedU = {
          ...selectedUsed,
          physicalStock: updated.physicalStock,
          mismatchDetected: updated.mismatchDetected,
          status: updated.status,
          auditItemId: updated.id,
        };
        setSelectedUsed(updatedU);
        setUsedModels((prev) =>
          prev.map((u) =>
            u.brand === selectedUsed.brand && u.model === selectedUsed.model ? updatedU : u
          )
        );
      }
      setPhysicalStock("");
      fetchTask();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const handleReportMissing = async () => {
    if (!id || !reportImei.trim() || !selectedVariant && !selectedUsed) return;
    const auditItemId = selectedVariant?.auditItemId ?? selectedUsed?.auditItemId;
    if (!auditItemId) {
      setError("Save physical count first to report missing IMEI.");
      return;
    }
    setReporting(true);
    setError(null);
    try {
      const res = await fetch(`/api/stock-audit/${id}/items/${auditItemId}/issues`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ imei: reportImei.trim(), reason: reportReason }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error ?? "Failed to report");
      }
      setReportImei("");
      setReportReason("LOST");
      fetchTask();
      fetchImeis();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to report");
    } finally {
      setReporting(false);
    }
  };

  const handleComplete = async () => {
    if (!id) return;
    setCompleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/stock-audit/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: "COMPLETED" }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error ?? "Failed to complete");
      }
      router.push("/stock-audit");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to complete");
    } finally {
      setCompleting(false);
    }
  };

  const handlePendingInvestigation = async () => {
    if (!id) return;
    setCompleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/stock-audit/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: "PENDING_INVESTIGATION" }),
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error ?? "Failed");
      }
      router.push("/stock-audit");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setCompleting(false);
    }
  };

  const currentProduct = selectedVariant
    ? `${selectedVariant.productName} (${selectedVariant.sku})`
    : selectedUsed
      ? selectedUsed.label
      : null;

  if (loading || !task) {
    return (
      <div className="space-y-6">
        <Link href="/stock-audit" className="text-sm text-slate-500 hover:text-slate-700">
          ← Stock Audit
        </Link>
        <div className="p-8 text-center text-slate-500">Loading…</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/stock-audit" className="text-sm text-slate-500 hover:text-slate-700 mb-1 inline-block">
            ← Stock Audit
          </Link>
          <h1 className="text-xl font-semibold text-slate-900">Stock Audit</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {new Date(task.date).toLocaleDateString()} • {task.auditType.replace(/_/g, " ")} • Assigned to{" "}
            {task.staff?.name || task.staff?.username}
          </p>
        </div>
        {(task.status === "IN_PROGRESS" || task.status === "PENDING") && (
          <div className="flex gap-2">
            <button
              onClick={handlePendingInvestigation}
              disabled={completing}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-amber-200 text-amber-800 bg-amber-50 hover:bg-amber-100 disabled:opacity-50"
            >
              Mark Pending Investigation
            </button>
            <button
              onClick={handleComplete}
              disabled={completing}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
            >
              {completing ? "Completing…" : "Complete Audit"}
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Product selection */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Select Product</h2>
          {isNewStock && (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {variants.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setSelectedVariant(v);
                    setSelectedUsed(null);
                    setPhysicalStock(v.physicalStock != null ? String(v.physicalStock) : "");
                  }}
                  className={`w-full text-left px-4 py-3 rounded-lg border transition-colors ${
                    selectedVariant?.id === v.id
                      ? "border-slate-800 bg-slate-50"
                      : v.mismatchDetected
                        ? "border-rose-200 bg-rose-50/50"
                        : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="font-medium text-slate-900">{v.productName} ({v.sku})</div>
                  <div className="text-sm text-slate-500">
                    System: {v.systemStock} • Physical: {v.physicalStock ?? "—"}
                    {v.mismatchDetected && (
                      <span className="ml-2 text-rose-600 font-medium">Mismatch</span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
          {isUsedStock && (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {usedModels.map((u) => (
                <button
                  key={`${u.brand}-${u.model}`}
                  type="button"
                  onClick={() => {
                    setSelectedUsed(u);
                    setSelectedVariant(null);
                    setPhysicalStock(u.physicalStock != null ? String(u.physicalStock) : "");
                  }}
                  className={`w-full text-left px-4 py-3 rounded-lg border transition-colors ${
                    selectedUsed?.brand === u.brand && selectedUsed?.model === u.model
                      ? "border-slate-800 bg-slate-50"
                      : u.mismatchDetected
                        ? "border-rose-200 bg-rose-50/50"
                        : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="font-medium text-slate-900">{u.label}</div>
                  <div className="text-sm text-slate-500">
                    System: {u.systemStock} • Physical: {u.physicalStock ?? "—"}
                    {u.mismatchDetected && (
                      <span className="ml-2 text-rose-600 font-medium">Mismatch</span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Physical count & IMEI investigation */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          {currentProduct ? (
            <>
              <h2 className="text-lg font-semibold text-slate-900 mb-4">{currentProduct}</h2>
              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">System Stock</label>
                  <p className="text-lg font-semibold">
                    {(selectedVariant?.systemStock ?? selectedUsed?.systemStock) ?? 0}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Physical Stock</label>
                  <p className="text-lg font-semibold">
                    {(selectedVariant?.physicalStock ?? selectedUsed?.physicalStock) ?? "—"}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Enter Physical Count</label>
                  <input
                    type="number"
                    min={0}
                    className={inputBase}
                    value={physicalStock}
                    onChange={(e) => setPhysicalStock(e.target.value)}
                    placeholder="0"
                  />
                </div>
                <button
                  onClick={handleSavePhysical}
                  disabled={saving}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
                >
                  {saving ? "Saving…" : "Save Physical Count"}
                </button>
              </div>

              {(selectedVariant?.mismatchDetected || selectedUsed?.mismatchDetected) && (
                <div className="border-t border-slate-200 pt-6">
                  <h3 className="font-semibold text-slate-900 mb-3">IMEI Investigation</h3>
                  <p className="text-sm text-slate-600 mb-3">Mark which IMEI is missing and select reason:</p>
                  {loadingImeis ? (
                    <p className="text-sm text-slate-500">Loading IMEIs…</p>
                  ) : (
                    <>
                      <div className="space-y-2 max-h-40 overflow-y-auto mb-4">
                        {imeis.map((i) => (
                          <div
                            key={i.id || i.imei}
                            className="px-3 py-2 rounded bg-slate-50 text-sm font-mono"
                          >
                            {i.imei ?? "—"}
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2 flex-wrap">
                        <input
                          type="text"
                          className="flex-1 min-w-[120px] px-3 py-2 text-sm rounded-lg border border-slate-200"
                          value={reportImei}
                          onChange={(e) => setReportImei(e.target.value)}
                          placeholder="IMEI"
                        />
                        <select
                          className="px-3 py-2 text-sm rounded-lg border border-slate-200"
                          value={reportReason}
                          onChange={(e) => setReportReason(e.target.value)}
                        >
                          {MISSING_REASONS.map((r) => (
                            <option key={r.value} value={r.value}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={handleReportMissing}
                          disabled={reporting || !reportImei.trim()}
                          className="px-4 py-2 text-sm font-medium rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                        >
                          {reporting ? "Reporting…" : "Report Missing"}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </>
          ) : (
            <p className="text-slate-500">Select a product to enter physical count.</p>
          )}
        </div>
      </div>
    </div>
  );
}
