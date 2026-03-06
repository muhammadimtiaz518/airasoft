"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type StaffTask = {
  id: number;
  title: string;
  description: string | null;
  type: string;
  status: string;
  dueDate: string | null;
  completedAt: string | null;
  staff: { id: number; username: string; name: string | null };
};

type Staff = { id: number; username: string; name: string | null };

const TASK_TYPES: Record<string, string> = {
  AUDIT_NEW_STOCK: "Audit New Stock",
  AUDIT_USED_STOCK: "Audit Used Stock",
  CHECK_SUPPLIER_DELIVERY: "Check Supplier Delivery",
  CALL_DEALER: "Call Dealer",
  OTHER: "Other",
};

export default function StaffTasksPage() {
  const [tasks, setTasks] = useState<StaffTask[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [staffId, setStaffId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState("OTHER");
  const [dueDate, setDueDate] = useState("");
  const [creating, setCreating] = useState(false);
  const [isOwner, setIsOwner] = useState(false);

  const fetchTasks = () => {
    fetch("/api/staff/tasks", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Forbidden"))))
      .then((d) => {
        setTasks(Array.isArray(d) ? d : []);
        setError(null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load");
        setTasks([]);
      });
  };

  useEffect(() => {
    Promise.all([
      fetch("/api/staff/tasks", { credentials: "include" }).then((r) => (r.ok ? r.json() : [])),
      fetch("/api/staff", { credentials: "include" }).then((r) => (r.ok ? r.json() : [])),
      fetch("/api/auth/me", { credentials: "include" }).then((r) => (r.ok ? r.json() : { role: "" })),
    ])
      .then(([tasksData, staffData, meData]) => {
        setTasks(Array.isArray(tasksData) ? tasksData : []);
        setStaff(Array.isArray(staffData) ? staffData.filter((s: { role: string }) => s.role !== "OWNER") : []);
        setIsOwner(meData?.role === "OWNER" || meData?.role === "MANAGER");
        setError(null);
      })
      .catch(() => {
        setError("Failed to load");
        setTasks([]);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffId || !title.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/staff/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          staffId: parseInt(staffId, 10),
          title: title.trim(),
          description: description.trim() || undefined,
          type,
          dueDate: dueDate || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create");
      setShowCreate(false);
      setStaffId("");
      setTitle("");
      setDescription("");
      setType("OTHER");
      setDueDate("");
      fetchTasks();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create");
    } finally {
      setCreating(false);
    }
  };

  const handleStatusChange = async (taskId: number, status: string) => {
    try {
      const res = await fetch(`/api/staff/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Failed to update");
      fetchTasks();
    } catch {
      setError("Failed to update task");
    }
  };

  const pending = tasks.filter((t) => t.status === "PENDING" || t.status === "IN_PROGRESS");
  const completed = tasks.filter((t) => t.status === "COMPLETED");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/staff" className="text-sm text-slate-500 hover:text-slate-700 mb-1 inline-block">
            ← Staff
          </Link>
          <h1 className="text-xl font-semibold text-slate-900">Staff Tasks</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {isOwner ? "Assign and manage tasks" : "Your assigned tasks"}
          </p>
        </div>
        {isOwner && (
          <button
            onClick={() => setShowCreate(true)}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700"
          >
            + Assign Task
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {showCreate && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Assign Task</h2>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Staff *</label>
              <select
                className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
                value={staffId}
                onChange={(e) => setStaffId(e.target.value)}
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
              <label className="block text-sm font-medium text-slate-700 mb-1">Title *</label>
              <input
                type="text"
                className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Audit new stock"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
              <textarea
                className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Type</label>
                <select
                  className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                >
                  {Object.entries(TASK_TYPES).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Due Date</label>
                <input
                  type="date"
                  className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={creating}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
              >
                {creating ? "Creating…" : "Create"}
              </button>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="p-8 text-center text-slate-500">Loading…</div>
      ) : (
        <>
          {pending.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <h2 className="px-4 py-3 bg-slate-50 font-medium text-slate-800">Pending Tasks</h2>
              <div className="divide-y divide-slate-100">
                {pending.map((t) => (
                  <div key={t.id} className="px-4 py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-medium text-slate-900">{t.title}</p>
                      <p className="text-sm text-slate-500">
                        {TASK_TYPES[t.type] || t.type}
                        {isOwner && ` • ${t.staff.name || t.staff.username}`}
                        {t.dueDate && ` • Due ${new Date(t.dueDate).toLocaleDateString()}`}
                      </p>
                      {t.description && (
                        <p className="text-sm text-slate-600 mt-1">{t.description}</p>
                      )}
                    </div>
                    {!isOwner && (
                      <div className="flex gap-2">
                        {t.status === "PENDING" && (
                          <button
                            onClick={() => handleStatusChange(t.id, "IN_PROGRESS")}
                            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                          >
                            Start
                          </button>
                        )}
                        <button
                          onClick={() => handleStatusChange(t.id, "COMPLETED")}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-500"
                        >
                          Complete
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {completed.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <h2 className="px-4 py-3 bg-slate-50 font-medium text-slate-800">Completed</h2>
              <div className="divide-y divide-slate-100">
                {completed.slice(0, 10).map((t) => (
                  <div key={t.id} className="px-4 py-3">
                    <p className="font-medium text-slate-900">{t.title}</p>
                    <p className="text-sm text-slate-500">
                      {TASK_TYPES[t.type] || t.type}
                      {isOwner && ` • ${t.staff.name || t.staff.username}`}
                      {t.completedAt && ` • Done ${new Date(t.completedAt).toLocaleDateString()}`}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tasks.length === 0 && (
            <div className="p-8 text-center text-slate-500 rounded-xl border border-slate-200 bg-white">
              No tasks yet. {isOwner ? "Assign a task to get started." : "You have no assigned tasks."}
            </div>
          )}
        </>
      )}
    </div>
  );
}
