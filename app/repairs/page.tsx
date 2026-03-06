"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

const STATUS_LABELS: Record<string, string> = {
  RECEIVED: "Received",
  DIAGNOSING: "Diagnosing",
  WAITING_PARTS: "Waiting Parts",
  REPAIRING: "Repairing",
  COMPLETED: "Completed",
  DELIVERED: "Delivered",
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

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

export default function RepairsPage() {
  const [jobs, setJobs] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (search) params.set("q", search);
    fetch(`/api/repairs?${params}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setJobs(Array.isArray(d) ? d : []))
      .catch(() => setJobs([]))
      .finally(() => setLoading(false));
  }, [statusFilter, search]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Repairs</h1>
          <p className="text-sm text-slate-500 mt-0.5">Mobile repair job management</p>
        </div>
        <Link
          href="/repairs/new"
          className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700"
        >
          + New Repair
        </Link>
      </div>

      <div className="flex gap-3 flex-wrap">
        <input
          type="text"
          placeholder="Search customer, phone, model, IMEI..."
          className="px-3 py-2 text-sm rounded-lg border border-slate-200 w-64"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="px-3 py-2 text-sm rounded-lg border border-slate-200"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          {Object.entries(STATUS_LABELS).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading…</div>
        ) : jobs.length === 0 ? (
          <div className="p-8 text-center text-slate-500">No repair jobs yet.</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 font-medium text-slate-700">Customer</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Device</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Status</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Technician</th>
                <th className="text-right px-4 py-3 font-medium text-slate-700">Total</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Received</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={String(j.id)} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{String(j.customerName)}</div>
                    <div className="text-xs text-slate-500">{String(j.customerPhone)}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div>{String(j.deviceModel)}</div>
                    {j.imei ? <div className="text-xs text-slate-500">{String(j.imei)}</div> : null}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                      (j.status as string) === "DELIVERED" ? "bg-green-100 text-green-800" :
                      (j.status as string) === "COMPLETED" ? "bg-emerald-100 text-emerald-800" :
                      "bg-slate-100 text-slate-700"
                    }`}>
                      {STATUS_LABELS[String(j.status)] ?? String(j.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {(j.technician as { name?: string; username?: string })?.name ?? (j.technician as { username?: string })?.username ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-right font-medium">
                    {formatCurrency(Number(j.totalCost ?? 0))}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(String(j.receivedAt))}</td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/repairs/${j.id}`}
                      className="text-slate-600 hover:text-slate-900 text-sm font-medium"
                    >
                      View
                    </Link>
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
