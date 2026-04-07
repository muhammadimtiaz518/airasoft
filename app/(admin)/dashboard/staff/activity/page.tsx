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
  CREATE_INVOICE: "Created Sale Invoice",
  EDIT_INVOICE: "Edit Sale Invoice",
  DELETE_INVOICE: "Delete Invoice",
  RECORD_PAYMENT: "Dealer Payment Entry",
  EDIT_STOCK: "Stock Adjustment",
  CREATE_PURCHASE: "Purchase Invoice Creation",
  PRICE_CHANGED: "Change Product Price",
  USER_CREATED: "Customer Creation",
  USED_MOBILE_ENTRY: "Used Mobile Entry",
  LOGIN: "Login",
  LOGOUT: "Logout",
  SETTINGS_CHANGED: "Settings Changed",
  AUDIT_PERFORMED: "Audit Performed",
};

export default function DashboardStaffActivityPage() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState("");
  const [staffList, setStaffList] = useState<{ id: number; name: string | null; username: string }[]>([]);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = userId ? `?userId=${userId}` : "";
      const res = await fetch(`/api/staff/activity${params}`, { credentials: "include" });
      if (res.status === 403) {
        setError("Only the shop owner can view activity logs.");
        setLogs([]);
        return;
      }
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
    fetch("/api/staff", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((arr) => setStaffList(Array.isArray(arr) ? arr : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const formatDateTime = (s: string) => {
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

  const staffName = (u: ActivityLog["user"]) => u.name || u.username || "-";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link href="/dashboard" className="text-sm text-slate-500 hover:text-slate-700 mb-1 inline-block">
            Back to Dashboard
          </Link>
          <h1 className="text-xl font-bold text-slate-900">Staff Activity Log</h1>
          <p className="text-sm text-slate-500 mt-0.5">Track staff actions. Owner only.</p>
        </div>
        <select
          value={userId}
          onChange={(e) => setUserId(e.target.value)}
          className="px-4 py-2 text-sm rounded-lg border border-slate-200 bg-white max-w-xs"
        >
          <option value="">All staff</option>
          {staffList.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name || s.username}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-4 py-3 font-medium text-slate-600">Staff Name</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Action</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Details</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Date and Time</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">Loading</td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">No activity yet</td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-800">{staffName(log.user)}</td>
                  <td className="px-4 py-3 text-slate-700">{ACTION_LABELS[log.action] || log.action}</td>
                  <td className="px-4 py-3 text-slate-600">{log.details || "-"}</td>
                  <td className="px-4 py-3 text-slate-600">{formatDateTime(log.createdAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
