"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type AuditRecord = {
  id: number;
  model: string;
  systemQty: number;
  physicalQty: number;
  missingCount: number;
  reason: string;
  createdAt: string;
  staff: { name: string | null; username: string } | null;
};

const REASON_LABELS: Record<string, string> = {
  LOST: "Lost",
  SALE_NOT_RECORDED: "Sale not recorded",
  REPAIR: "Repair",
  TRANSFER: "Transfer",
  OTHER: "Other",
};

function formatDate(s: string): string {
  try {
    return new Date(s).toLocaleDateString("en-CA", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return s;
  }
}

export default function AuditReportPage() {
  const [records, setRecords] = useState<AuditRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/audit/records", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setRecords(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load report");
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link href="/reports" className="text-sm font-medium text-slate-500 hover:text-slate-700 mb-1 inline-block">
            ← Reports
          </Link>
          <h1 className="text-xl font-semibold text-slate-900">Stock Audit Report</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            History of stock audits and missing phone records
          </p>
        </div>
        <Link
          href="/inventory/audit"
          className="inline-flex items-center px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
        >
          New Audit
        </Link>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-4 py-3 font-medium text-slate-600">Date</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Model</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">System Qty</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Physical Qty</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Missing Phones</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Reason</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Staff Name</th>
            </tr>
          </thead>
          <tbody>
            {records.map((r) => (
              <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-3 text-slate-600">{formatDate(r.createdAt)}</td>
                <td className="px-4 py-3 font-medium text-slate-800">{r.model}</td>
                <td className="px-4 py-3 text-right text-slate-600">{r.systemQty}</td>
                <td className="px-4 py-3 text-right text-slate-600">{r.physicalQty}</td>
                <td className="px-4 py-3 text-right">
                  <span
                    className={
                      r.missingCount > 0 ? "font-medium text-rose-600" : "text-slate-600"
                    }
                  >
                    {r.missingCount}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {REASON_LABELS[r.reason] ?? r.reason}
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {r.staff?.name ?? r.staff?.username ?? "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {records.length === 0 && (
          <div className="p-8 text-center text-slate-500">No audit records yet.</div>
        )}
      </div>
    </div>
  );
}
