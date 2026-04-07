"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

const IMEI_REGEX = /^[0-9]{15}$/;

type Dealer = { id: number; name: string; shopName?: string | null };
type DealerReturnRecord = {
  id: number;
  imei: string;
  reason: string;
  resolution: string;
  date: string;
  dealer: { name: string; shopName?: string | null };
  sale?: { invoiceNo: string } | null;
};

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

export default function DealerReturnsPage() {
  const [dealers, setDealers] = useState<Dealer[]>([]);
  const [returns, setReturns] = useState<DealerReturnRecord[]>([]);
  const [dealerId, setDealerId] = useState("");
  const [saleId, setSaleId] = useState("");
  const [imei, setImei] = useState("");
  const [reason, setReason] = useState("Defective");
  const [resolution, setResolution] = useState<"PENDING" | "REPLACEMENT" | "REFUND" | "CREDIT_NOTE">("PENDING");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(() => {
    setLoading(true);
    const params = dealerId ? `?dealerId=${dealerId}` : "";
    Promise.all([
      fetch("/api/dealers", { credentials: "include" }),
      fetch(`/api/dealer-returns${params}`, { credentials: "include" }),
    ])
      .then(([dRes, rRes]) => Promise.all([dRes.json(), rRes.json()]))
      .then(([dData, rData]) => {
        setDealers(Array.isArray(dData) ? dData : []);
        setReturns(Array.isArray(rData) ? rData : []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [dealerId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dealerId || !imei.trim()) {
      setToast({ message: "Select dealer and enter IMEI", type: "error" });
      return;
    }
    if (!IMEI_REGEX.test(imei.replace(/\D/g, ""))) {
      setToast({ message: "IMEI must be exactly 15 digits", type: "error" });
      return;
    }
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch("/api/dealer-returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          dealerId: Number(dealerId),
          saleId: saleId ? Number(saleId) : null,
          imei: imei.replace(/\D/g, ""),
          reason: reason.trim() || "Defective",
          resolution,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed to process return");
      setToast({ message: "Return recorded. IMEI status set to RETURNED_FROM_DEALER.", type: "success" });
      setImei("");
      setSaleId("");
      fetchData();
    } catch (err) {
      setToast({ message: err instanceof Error ? err.message : "Failed", type: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <Link href="/dealers" className="text-slate-500 hover:text-slate-700">
            ← Dealers
          </Link>
          <h2 className="text-lg font-semibold text-slate-900">Dealer Returns</h2>
        </div>
      </div>

      {toast && (
        <div
          className={`rounded-lg px-4 py-3 text-sm ${
            toast.type === "success" ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800"
          }`}
        >
          {toast.message}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="font-medium text-slate-900 mb-4">Record Return</h3>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Dealer *</label>
            <select
              value={dealerId}
              onChange={(e) => setDealerId(e.target.value)}
              className="w-full px-4 py-2 rounded-lg border border-slate-200"
              required
            >
              <option value="">Select dealer</option>
              {dealers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} {d.shopName ? `(${d.shopName})` : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">IMEI *</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={15}
              value={imei}
              onChange={(e) => setImei(e.target.value.replace(/\D/g, ""))}
              placeholder="15-digit IMEI"
              className="w-full px-4 py-2 rounded-lg border border-slate-200 font-mono"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Reason</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Defective"
              className="w-full px-4 py-2 rounded-lg border border-slate-200"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Resolution</label>
            <select
              value={resolution}
              onChange={(e) => setResolution(e.target.value as typeof resolution)}
              className="w-full px-4 py-2 rounded-lg border border-slate-200"
            >
              <option value="PENDING">Pending</option>
              <option value="REPLACEMENT">Replacement</option>
              <option value="REFUND">Refund</option>
              <option value="CREDIT_NOTE">Credit Note</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">Sale ID (optional)</label>
            <input
              type="number"
              value={saleId}
              onChange={(e) => setSaleId(e.target.value)}
              placeholder="Link to original sale"
              className="w-full px-4 py-2 rounded-lg border border-slate-200"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={saving || !dealerId || !imei}
              className="px-6 py-2.5 rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? "Processing…" : "Record Return"}
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
          <h3 className="font-medium text-slate-900">Recent Returns</h3>
          <select
            value={dealerId}
            onChange={(e) => setDealerId(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200"
          >
            <option value="">All dealers</option>
            {dealers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 font-medium text-slate-600">Date</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Dealer</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">IMEI</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Reason</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Resolution</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                    Loading…
                  </td>
                </tr>
              ) : returns.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                    No dealer returns yet.
                  </td>
                </tr>
              ) : (
                returns.map((r) => (
                  <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                    <td className="px-4 py-3 text-slate-600">{formatDate(r.date)}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {r.dealer.name} {r.dealer.shopName ? `(${r.dealer.shopName})` : ""}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">{r.imei}</td>
                    <td className="px-4 py-3 text-slate-600">{r.reason}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                          r.resolution === "PENDING"
                            ? "bg-amber-100 text-amber-800"
                            : r.resolution === "REFUND"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {r.resolution.replace("_", " ")}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
