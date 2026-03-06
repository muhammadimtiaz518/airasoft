"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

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

export default function WarrantyPage() {
  const [warranties, setWarranties] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (search) {
      if (/^[0-9]{15}$/.test(search.trim())) params.set("imei", search.trim());
      else params.set("customerName", search.trim());
    }
    fetch(`/api/warranties?${params}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setWarranties(Array.isArray(d) ? d : []))
      .catch(() => setWarranties([]))
      .finally(() => setLoading(false));
  }, [statusFilter, search]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Warranty</h1>
          <p className="text-sm text-slate-500 mt-0.5">Track product warranties</p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/warranty/check"
            className="px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-200 hover:bg-slate-50"
          >
            Warranty Check
          </Link>
          <Link
            href="/warranty/claims"
            className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700"
          >
            Claims
          </Link>
        </div>
      </div>

      <div className="flex gap-3">
        <input
          type="text"
          placeholder="Search by IMEI or customer name..."
          className="px-3 py-2 text-sm rounded-lg border border-slate-200 w-72"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="px-3 py-2 text-sm rounded-lg border border-slate-200"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All</option>
          <option value="active">Active</option>
          <option value="expired">Expired</option>
        </select>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading…</div>
        ) : warranties.length === 0 ? (
          <div className="p-8 text-center text-slate-500">No warranties found.</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 font-medium text-slate-700">IMEI</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Model</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Customer</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Sale Date</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Expiry</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Status</th>
              </tr>
            </thead>
            <tbody>
              {warranties.map((w) => (
                <tr key={String(w.id)} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-slate-800">{String(w.imei)}</td>
                  <td className="px-4 py-3">{String(w.model)}</td>
                  <td className="px-4 py-3">
                    <div>{(w.customer as { name?: string })?.name ?? "—"}</div>
                    {(w.customer as { phone?: string })?.phone && (
                      <div className="text-xs text-slate-500">{(w.customer as { phone?: string }).phone}</div>
                    )}
                  </td>
                  <td className="px-4 py-3">{formatDate(String(w.saleDate))}</td>
                  <td className="px-4 py-3">{formatDate(String(w.expiryDate))}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                      (w.status as string) === "ACTIVE" ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-600"
                    }`}>
                      {String(w.status ?? "—")}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
