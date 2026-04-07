"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type DashboardData = {
  date: string;
  tasks: {
    id: number;
    status: string;
    staff: { name: string | null; username: string };
    items: { issues: { imei: string; reason: string; status: string }[] }[];
  }[];
  summary: {
    totalTasks: number;
    completed: number;
    inProgress: number;
    pendingInvestigation: number;
    totalIssues: number;
    pendingIssues: number;
    resolvedIssues: number;
  };
  missingPhones: { imei: string; reason: string; product: string; status: string }[];
};

export default function StockAuditDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/stock-audit/dashboard?date=${date}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch");
      const d = await res.json();
      setData(d);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const statusBadge = (s: string) => {
    const map: Record<string, string> = {
      PENDING: "bg-amber-100 text-amber-800",
      IN_PROGRESS: "bg-blue-100 text-blue-800",
      COMPLETED: "bg-emerald-100 text-emerald-800",
      PENDING_INVESTIGATION: "bg-rose-100 text-rose-800",
    };
    return map[s] ?? "bg-slate-100 text-slate-700";
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/stock-audit" className="text-sm text-slate-500 hover:text-slate-700 mb-1 inline-block">
            ← Stock Audit
          </Link>
          <h1 className="text-xl font-semibold text-slate-900">Audit Dashboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Daily audit progress, missing phones, and issue tracking
          </p>
        </div>
        <div>
          <input
            type="date"
            className="px-4 py-2 text-sm rounded-lg border border-slate-200"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-8 text-center text-slate-500">Loading…</div>
      ) : data ? (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-sm text-slate-500">Total Tasks</p>
              <p className="text-2xl font-semibold text-slate-900">{data.summary.totalTasks}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-sm text-slate-500">Completed</p>
              <p className="text-2xl font-semibold text-emerald-600">{data.summary.completed}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-sm text-slate-500">In Progress</p>
              <p className="text-2xl font-semibold text-blue-600">{data.summary.inProgress}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-sm text-slate-500">Pending Investigation</p>
              <p className="text-2xl font-semibold text-amber-600">{data.summary.pendingInvestigation}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-sm text-slate-500">Missing Phones</p>
              <p className="text-2xl font-semibold text-rose-600">{data.summary.totalIssues}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-sm text-slate-500">Resolved</p>
              <p className="text-2xl font-semibold text-emerald-600">{data.summary.resolvedIssues}</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <h2 className="px-6 py-4 text-lg font-semibold text-slate-900 border-b border-slate-200">
              Audit Tasks
            </h2>
            {data.tasks.length === 0 ? (
              <div className="p-8 text-center text-slate-500">No audit tasks for this date.</div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="text-left px-4 py-3 font-medium text-slate-700">Staff</th>
                    <th className="text-left px-4 py-3 font-medium text-slate-700">Status</th>
                    <th className="text-right px-4 py-3 font-medium text-slate-700">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.tasks.map((t) => (
                    <tr key={t.id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="px-4 py-3">{t.staff?.name || t.staff?.username}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${statusBadge(t.status)}`}>
                          {t.status.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/stock-audit/${t.id}`}
                          className="text-slate-600 hover:text-slate-900 font-medium"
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

          {data.missingPhones.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <h2 className="px-6 py-4 text-lg font-semibold text-slate-900 border-b border-slate-200">
                Missing Phones
              </h2>
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="text-left px-4 py-3 font-medium text-slate-700">IMEI</th>
                    <th className="text-left px-4 py-3 font-medium text-slate-700">Product</th>
                    <th className="text-left px-4 py-3 font-medium text-slate-700">Reason</th>
                    <th className="text-left px-4 py-3 font-medium text-slate-700">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.missingPhones.map((m, idx) => (
                    <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono">{m.imei}</td>
                      <td className="px-4 py-3">{m.product}</td>
                      <td className="px-4 py-3">{m.reason.replace(/_/g, " ")}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-medium ${
                            m.status === "RESOLVED" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {m.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
