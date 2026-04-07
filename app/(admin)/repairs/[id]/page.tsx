"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

const STATUS_OPTIONS = [
  { value: "RECEIVED", label: "Received" },
  { value: "DIAGNOSING", label: "Diagnosing" },
  { value: "WAITING_PARTS", label: "Waiting Parts" },
  { value: "REPAIRING", label: "Repairing" },
  { value: "COMPLETED", label: "Completed" },
  { value: "DELIVERED", label: "Delivered" },
];

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDate(s: string): string {
  try {
    return new Date(s).toLocaleString("en", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return s;
  }
}

export default function RepairDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const [job, setJob] = useState<Record<string, unknown> | null>(null);
  const [technicians, setTechnicians] = useState<{ id: number; name: string | null; username: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [form, setForm] = useState({
    status: "",
    technicianId: "",
    serviceCharges: "",
    partsCost: "",
  });

  useEffect(() => {
    if (!id) return;
    Promise.all([
      fetch(`/api/repairs/${id}`, { credentials: "include" }).then((r) => r.json()),
      fetch("/api/staff", { credentials: "include" }).then((r) => r.json()).then((s: { id: number; name?: string; username: string; role?: string }[]) =>
        (Array.isArray(s) ? s : []).filter((u) => u.role === "TECHNICIAN" || u.role === "OWNER" || u.role === "MANAGER")
      ).catch(() => []),
    ])
      .then(([j, techs]) => {
        setJob(j);
        setForm({
          status: String(j.status ?? ""),
          technicianId: j.technicianId ? String(j.technicianId) : "",
          serviceCharges: String(j.serviceCharges ?? 0),
          partsCost: String(j.partsCost ?? 0),
        });
        setTechnicians(
          (Array.isArray(techs) ? techs : []).map((t) => ({
            id: t.id,
            name: t.name ?? null,
            username: t.username,
          }))
        );
      })
      .catch(() => setJob(null))
      .finally(() => setLoading(false));
  }, [id]);

  const handleSave = async () => {
    if (!job) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/repairs/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          status: form.status,
          technicianId: form.technicianId ? parseInt(form.technicianId, 10) : null,
          serviceCharges: parseFloat(form.serviceCharges) || 0,
          partsCost: parseFloat(form.partsCost) || 0,
        }),
      });
      const updated = await res.json();
      if (res.ok) {
        setJob(updated);
        setEditMode(false);
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading || !job) {
    return (
      <div className="p-8">
        {loading ? "Loading…" : "Repair not found."}
      </div>
    );
  }

  const tech = job.technician as { id: number; name?: string; username?: string } | null;

  return (
    <div className="max-w-2xl space-y-6">
      <Link href="/repairs" className="text-sm text-slate-500 hover:text-slate-700">
        ← Repairs
      </Link>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-slate-900">
          Repair #{String(job.id)} — {String(job.deviceModel ?? "")}
        </h1>
        {!editMode ? (
          <button
            onClick={() => setEditMode(true)}
            className="px-3 py-1.5 text-sm font-medium rounded-lg border border-slate-200 hover:bg-slate-50"
          >
            Edit
          </button>
        ) : (
          <div className="flex gap-2">
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-3 py-1.5 text-sm font-medium rounded-lg bg-slate-800 text-white disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save"}
            </button>
            <button
              onClick={() => setEditMode(false)}
              className="px-3 py-1.5 text-sm font-medium rounded-lg border border-slate-200"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase">Customer</div>
            <div className="font-medium">{String(job.customerName)}</div>
            <div className="text-sm text-slate-600">{String(job.customerPhone)}</div>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase">Device</div>
            <div className="font-medium">{String(job.deviceModel)}</div>
            {job.imei ? <div className="text-sm text-slate-600">IMEI: {String(job.imei)}</div> : null}
          </div>
        </div>
        <div>
          <div className="text-xs font-medium text-slate-500 uppercase">Problem</div>
          <div className="text-slate-800">{String(job.problemDescription)}</div>
        </div>
        {job.accessoriesReceived ? (
          <div>
            <div className="text-xs font-medium text-slate-500 uppercase">Accessories Received</div>
            <div className="text-slate-800">{String(job.accessoriesReceived)}</div>
          </div>
        ) : null}

        {editMode ? (
          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-200">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
              <select
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              >
                {STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Technician</label>
              <select
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                value={form.technicianId}
                onChange={(e) => setForm((f) => ({ ...f, technicianId: e.target.value }))}
              >
                <option value="">— None —</option>
                {technicians.map((t) => (
                  <option key={t.id} value={t.id}>{t.name ?? t.username}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Service Charges</label>
              <input
                type="number"
                step="0.01"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                value={form.serviceCharges}
                onChange={(e) => setForm((f) => ({ ...f, serviceCharges: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Parts Cost</label>
              <input
                type="number"
                step="0.01"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                value={form.partsCost}
                onChange={(e) => setForm((f) => ({ ...f, partsCost: e.target.value }))}
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-200">
            <div>
              <div className="text-xs font-medium text-slate-500 uppercase">Status</div>
              <div className="font-medium">{String(job.status)}</div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500 uppercase">Technician</div>
              <div>{tech ? (tech.name ?? tech.username) : "—"}</div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500 uppercase">Service Charges</div>
              <div>{formatCurrency(Number(job.serviceCharges ?? 0))}</div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500 uppercase">Parts Cost</div>
              <div>{formatCurrency(Number(job.partsCost ?? 0))}</div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500 uppercase">Total</div>
              <div className="font-semibold">{formatCurrency(Number(job.totalCost ?? 0))}</div>
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
          <div>Received: {formatDate(String(job.receivedAt))}</div>
          {job.completedAt ? <div>Completed: {formatDate(String(job.completedAt))}</div> : null}
          {job.deliveredAt ? <div>Delivered: {formatDate(String(job.deliveredAt))}</div> : null}
        </div>
      </div>
    </div>
  );
}
