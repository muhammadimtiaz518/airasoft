"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

const STATUS_LABELS: Record<string, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  RESOLVED: "Resolved",
};

function formatDate(s: string): string {
  try {
    return new Date(s).toLocaleDateString("en", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return s;
  }
}

export default function WarrantyClaimsPage() {
  const [claims, setClaims] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ imei: "", issueDescription: "" });
  const [saving, setSaving] = useState(false);

  const fetchClaims = () => {
    fetch("/api/warranty-claims", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setClaims(Array.isArray(d) ? d : []))
      .catch(() => setClaims([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchClaims();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/warranty-claims", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setShowNew(false);
        setForm({ imei: "", issueDescription: "" });
        fetchClaims();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/warranty" className="text-sm text-slate-500 hover:text-slate-700 mb-1 inline-block">
            ← Warranty
          </Link>
          <h1 className="text-xl font-semibold text-slate-900">Warranty Claims</h1>
        </div>
        <button
          onClick={() => setShowNew(true)}
          className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700"
        >
          + New Claim
        </button>
      </div>

      {showNew && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-medium mb-4">New Warranty Claim</h2>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">IMEI *</label>
              <input
                type="text"
                className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
                value={form.imei}
                onChange={(e) => setForm((f) => ({ ...f, imei: e.target.value.replace(/\D/g, "").slice(0, 15) }))}
                required
                placeholder="15 digits"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Issue Description *</label>
              <textarea
                className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
                rows={3}
                value={form.issueDescription}
                onChange={(e) => setForm((f) => ({ ...f, issueDescription: e.target.value }))}
                required
                placeholder="Describe the warranty issue..."
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white disabled:opacity-50"
              >
                {saving ? "Creating…" : "Create Claim"}
              </button>
              <button
                type="button"
                onClick={() => setShowNew(false)}
                className="px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-200"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading…</div>
        ) : claims.length === 0 ? (
          <div className="p-8 text-center text-slate-500">No warranty claims yet.</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 font-medium text-slate-700">IMEI</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Issue</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Status</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Date</th>
              </tr>
            </thead>
            <tbody>
              {claims.map((c) => (
                <tr key={String(c.id)} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono">{String(c.imei)}</td>
                  <td className="px-4 py-3 max-w-xs truncate">{String(c.issueDescription)}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                      (c.status as string) === "RESOLVED" ? "bg-green-100 text-green-800" :
                      (c.status as string) === "REJECTED" ? "bg-rose-100 text-rose-800" :
                      "bg-slate-100 text-slate-700"
                    }`}>
                      {STATUS_LABELS[String(c.status)] ?? String(c.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(String(c.createdAt))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
