"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type ActivityLog = {
  id: number;
  action: string;
  module: string;
  details: string | null;
  createdAt: string;
  user: { id: number; username: string; name: string | null; role: string };
};

const ACTION_LABELS: Record<string, string> = {
  CREATE_INVOICE: "Sales created",
  EDIT_STOCK: "Stock edited",
  DELETE_INVOICE: "Invoice deleted",
  RECORD_PAYMENT: "Payment recorded",
  AUDIT_PERFORMED: "Audit performed",
};

export default function StaffActivityPage() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState("");

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = userId ? `?userId=${userId}` : "";
      const res = await fetch(`/api/staff/activity${params}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setLogs(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const formatDate = (s: string) => {
    try {
      return new Date(s).toLocaleString("en-CA", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return s;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link href="/staff" className="text-sm text-slate-500 hover:text-slate-700 mb-1 inline-block">
            ← Staff
          </Link>
          <h1 className="text-xl font-bold text-slate-900">Staff Activity Log</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track staff actions: sales, stock edits, audits
          </p>
        </div>
        <select
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          className="px-4 py-2 text-sm rounded-lg border border-slate-200 bg-white max-w-xs"
        >
          <option value="">All staff</option>
          {/* Populated via /api/staff if needed */}
        </select>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 font-medium text-slate-600">Date</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Staff</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Action</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Module</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Details</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    Loading…
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    No activity logs yet
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {formatDate(log.createdAt)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {log.user.name || log.user.username}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {ACTION_LABELS[log.action] ?? log.action}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{log.module}</td>
                    <td className="px-4 py-3 text-slate-500 max-w-xs truncate">
                      {log.details ?? "—"}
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
