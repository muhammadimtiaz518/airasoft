"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";

type StaffTask = {
  id: number;
  title: string;
  description: string | null;
  type: string;
  status: string;
  dueDate: string | null;
  completedAt: string | null;
};

const TASK_TYPES: Record<string, string> = {
  AUDIT_NEW_STOCK: "Audit new stock",
  AUDIT_USED_STOCK: "Audit used stock",
  CHECK_SUPPLIER_DELIVERY: "Supplier delivery",
  CALL_DEALER: "Call dealer",
  OTHER: "Other",
};

export default function MobileStaffTasksPage() {
  const [tasks, setTasks] = useState<StaffTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTasks = useCallback(() => {
    fetch("/api/staff/tasks", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Failed to load"))))
      .then((d) => {
        setTasks(Array.isArray(d) ? d : []);
        setError(null);
      })
      .catch(() => {
        setError("Could not load tasks");
        setTasks([]);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchTasks();
    const id = window.setInterval(fetchTasks, 15000);
    return () => window.clearInterval(id);
  }, [fetchTasks]);

  const updateStatus = async (taskId: number, status: string) => {
    try {
      const res = await fetch(`/api/staff/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("update failed");
      fetchTasks();
    } catch {
      setError("Could not update task");
    }
  };

  const pending = tasks.filter((t) => t.status === "PENDING" || t.status === "IN_PROGRESS");
  const completed = tasks.filter((t) => t.status === "COMPLETED");

  return (
    <div className="min-h-[100dvh] bg-slate-50 pb-24">
      <div className="max-w-lg mx-auto px-4 pt-6">
        <Link
          href="/staff/dashboard"
          className="text-sm font-medium text-emerald-700 hover:text-emerald-800"
        >
          ← Dashboard
        </Link>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">My tasks</h1>
        <p className="text-sm text-slate-500 mt-1">Assigned by your manager. Refreshes automatically.</p>

        {error ? (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="mt-8 text-center text-slate-500">Loading…</div>
        ) : (
          <div className="mt-6 space-y-6">
            {pending.length > 0 && (
              <section>
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Active</h2>
                <ul className="space-y-3">
                  {pending.map((t) => (
                    <li
                      key={t.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <p className="font-semibold text-slate-900">{t.title}</p>
                      <p className="text-xs text-slate-500 mt-1">
                        {TASK_TYPES[t.type] || t.type}
                        {t.dueDate ? ` · Due ${new Date(t.dueDate).toLocaleDateString()}` : ""}
                      </p>
                      {t.description ? (
                        <p className="text-sm text-slate-600 mt-2">{t.description}</p>
                      ) : null}
                      <div className="mt-3 flex flex-wrap gap-2">
                        {t.status === "PENDING" && (
                          <button
                            type="button"
                            onClick={() => void updateStatus(t.id, "IN_PROGRESS")}
                            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white"
                          >
                            Start
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void updateStatus(t.id, "COMPLETED")}
                          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-900"
                        >
                          Complete
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {completed.length > 0 && (
              <section>
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Done</h2>
                <ul className="space-y-2">
                  {completed.slice(0, 15).map((t) => (
                    <li key={t.id} className="rounded-xl border border-slate-100 bg-white/80 px-3 py-2 text-sm text-slate-600">
                      {t.title}
                      {t.completedAt && (
                        <span className="text-slate-400"> · {new Date(t.completedAt).toLocaleDateString()}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {tasks.length === 0 && (
              <p className="text-center text-slate-500 py-12">No tasks assigned.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
