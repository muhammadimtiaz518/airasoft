"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type AuditTask = {
  id: number;
  staffId: number;
  auditType: string;
  date: string;
  status: string;
  staff: { id: number; username: string; name: string | null };
  _count: { items: number };
};

type Staff = { id: number; username: string; name: string | null };

const AUDIT_TYPES = [
  { value: "NEW_STOCK", label: "New Stock" },
  { value: "USED_STOCK", label: "Used Stock" },
  { value: "FULL_STOCK", label: "Full Stock" },
];

const inputBase =
  "w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-300";

export default function StockAuditPage() {
  const [tasks, setTasks] = useState<AuditTask[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAssign, setShowAssign] = useState(false);
  const [assignStaffId, setAssignStaffId] = useState("");
  const [assignType, setAssignType] = useState("NEW_STOCK");
  const [assignDate, setAssignDate] = useState(new Date().toISOString().slice(0, 10));
  const [assigning, setAssigning] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [lockStaffDashboard, setLockStaffDashboard] = useState(false);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/stock-audit", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setTasks(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
      setTasks([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) =>
        setIsOwner(
          d?.role === "OWNER" || d?.role === "MANAGER" || d?.role === "SHOP_ADMIN"
        )
      )
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (isOwner) {
      fetch("/api/staff", { credentials: "include" })
        .then((r) => (r.ok ? r.json() : []))
        .then((d) => setStaff(Array.isArray(d) ? d : []))
        .catch(() => setStaff([]));
    }
  }, [isOwner]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignStaffId || !assignDate) return;
    setAssigning(true);
    setError(null);
    try {
      const res = await fetch("/api/stock-audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          staffId: parseInt(assignStaffId, 10),
          auditType: assignType,
          date: assignDate,
          lockDashboard: lockStaffDashboard,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to assign");
      setShowAssign(false);
      setAssignStaffId("");
      setAssignType("NEW_STOCK");
      setAssignDate(new Date().toISOString().slice(0, 10));
      setLockStaffDashboard(false);
      fetchTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to assign");
    } finally {
      setAssigning(false);
    }
  };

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
          <h1 className="text-xl font-semibold text-slate-900">Stock Audit</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Daily inventory verification. Staff perform audits and report missing IMEIs.
          </p>
        </div>
        <div className="flex gap-2">
          {isOwner && (
            <>
              <Link
                href="/stock-audit/dashboard"
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Dashboard
              </Link>
              <button
                onClick={() => setShowAssign(true)}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700"
              >
                + Assign Task
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {showAssign && isOwner && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Assign Audit Task</h2>
          <form onSubmit={handleAssign} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Staff *</label>
              <select
                className={inputBase}
                value={assignStaffId}
                onChange={(e) => setAssignStaffId(e.target.value)}
                required
              >
                <option value="">Select staff</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name || s.username}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Audit Type</label>
              <select
                className={inputBase}
                value={assignType}
                onChange={(e) => setAssignType(e.target.value)}
              >
                {AUDIT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Date *</label>
              <input
                type="date"
                className={inputBase}
                value={assignDate}
                onChange={(e) => setAssignDate(e.target.value)}
                required
              />
            </div>
            <div className="md:col-span-3">
              <label className="flex items-start gap-3 cursor-pointer rounded-lg border border-amber-200 bg-amber-50/80 px-4 py-3">
                <input
                  type="checkbox"
                  checked={lockStaffDashboard}
                  onChange={(e) => setLockStaffDashboard(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-slate-300"
                />
                <span>
                  <span className="block text-sm font-medium text-slate-800">Lock staff dashboard</span>
                  <span className="block text-xs text-slate-600 mt-0.5">
                    Staff must open and complete this audit before using other shortcuts until the audit is done.
                  </span>
                </span>
              </label>
            </div>
            <div className="md:col-span-3 flex gap-2">
              <button
                type="submit"
                disabled={assigning}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
              >
                {assigning ? "Assigning…" : "Assign"}
              </button>
              <button
                type="button"
                onClick={() => setShowAssign(false)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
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
        ) : tasks.length === 0 ? (
          <div className="p-8 text-center text-slate-500">
            No audit tasks. {isOwner ? "Assign a task to get started." : "You have no assigned audits."}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 font-medium text-slate-700">Date</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Type</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Assigned To</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Status</th>
                <th className="text-right px-4 py-3 font-medium text-slate-700">Actions</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((t) => (
                <tr key={t.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3">{new Date(t.date).toLocaleDateString()}</td>
                  <td className="px-4 py-3">{AUDIT_TYPES.find((a) => a.value === t.auditType)?.label ?? t.auditType}</td>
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
                      {t.status === "PENDING" || t.status === "IN_PROGRESS" ? "Perform Audit" : "View"}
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
