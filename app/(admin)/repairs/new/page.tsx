"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const inputBase = "w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-slate-300";
const labelBase = "block text-sm font-medium text-slate-700 mb-1";

export default function NewRepairPage() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    customerName: "",
    customerPhone: "",
    deviceModel: "",
    imei: "",
    problemDescription: "",
    accessoriesReceived: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/repairs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError((data as { error?: string }).error ?? "Failed to create");
        return;
      }
      router.push(`/repairs/${(data as { id: number }).id}`);
      router.refresh();
    } catch {
      setError("Failed to create repair");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl">
      <Link href="/repairs" className="text-sm text-slate-500 hover:text-slate-700 mb-4 inline-block">
        ← Repairs
      </Link>
      <h1 className="text-xl font-semibold text-slate-900 mb-6">New Repair Job</h1>

      {error && (
        <div className="mb-4 rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelBase}>Customer Name *</label>
          <input
            type="text"
            className={inputBase}
            value={form.customerName}
            onChange={(e) => setForm((f) => ({ ...f, customerName: e.target.value }))}
            required
            placeholder="Customer name"
          />
        </div>
        <div>
          <label className={labelBase}>Phone Number *</label>
          <input
            type="text"
            inputMode="tel"
            autoComplete="tel"
            className={inputBase}
            value={form.customerPhone}
            onChange={(e) => setForm((f) => ({ ...f, customerPhone: e.target.value }))}
            required
            placeholder="03XX XXXXXXX"
          />
        </div>
        <div>
          <label className={labelBase}>Device Model *</label>
          <input
            type="text"
            className={inputBase}
            value={form.deviceModel}
            onChange={(e) => setForm((f) => ({ ...f, deviceModel: e.target.value }))}
            required
            placeholder="e.g. iPhone 14 Pro"
          />
        </div>
        <div>
          <label className={labelBase}>IMEI (optional)</label>
          <input
            type="text"
            className={inputBase}
            value={form.imei}
            onChange={(e) => setForm((f) => ({ ...f, imei: e.target.value }))}
            placeholder="15 digits"
          />
        </div>
        <div>
          <label className={labelBase}>Problem Description *</label>
          <textarea
            className={inputBase}
            rows={3}
            value={form.problemDescription}
            onChange={(e) => setForm((f) => ({ ...f, problemDescription: e.target.value }))}
            required
            placeholder="Describe the issue..."
          />
        </div>
        <div>
          <label className={labelBase}>Accessories Received (optional)</label>
          <input
            type="text"
            className={inputBase}
            value={form.accessoriesReceived}
            onChange={(e) => setForm((f) => ({ ...f, accessoriesReceived: e.target.value }))}
            placeholder="SIM, Cover, Charger"
          />
        </div>
        <div className="flex gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
          >
            {saving ? "Creating…" : "Create Repair"}
          </button>
          <Link
            href="/repairs"
            className="px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
