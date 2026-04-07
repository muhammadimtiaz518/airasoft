"use client";

import React, { useState } from "react";
import Link from "next/link";

const ROLES = [
  { value: "CASHIER", label: "Cashier" },
  { value: "SALES", label: "Sales" },
  { value: "TECHNICIAN", label: "Technician" },
  { value: "MANAGER", label: "Manager" },
];

export default function AddStaffPage() {
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [role, setRole] = useState("CASHIER");
  const [salary, setSalary] = useState("");
  const [dailyBonus, setDailyBonus] = useState("");
  const [pin, setPin] = useState("");
  const [usernameOverride, setUsernameOverride] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [createdUsername, setCreatedUsername] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const password = pin.trim() || "123456";
    if (password.length < 6) {
      setError("PIN/Password must be at least 6 characters");
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        password,
        name: name.trim() || null,
        phone: mobile.trim() || null,
        role,
        monthlySalary: salary ? parseFloat(salary) : null,
        dailyAllowance: dailyBonus ? parseFloat(dailyBonus) : null,
      };
      const override = usernameOverride.trim();
      if (override) payload.username = override;

      const res = await fetch("/api/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create staff");
      setCreatedUsername(typeof data.username === "string" ? data.username : null);
      setSuccess(true);
      setName("");
      setMobile("");
      setSalary("");
      setDailyBonus("");
      setPin("");
      setUsernameOverride("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  if (success) {
    return (
      <div className="space-y-6">
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-800 space-y-2">
          <p className="font-medium">Staff added successfully.</p>
          {createdUsername ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-emerald-900">Login username:</span>
              <code className="rounded bg-white/80 px-2 py-0.5 border border-emerald-200 font-mono text-emerald-950">
                {createdUsername}
              </code>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(createdUsername);
                }}
                className="text-emerald-700 underline hover:text-emerald-900"
              >
                Copy
              </button>
            </div>
          ) : null}
        </div>
        <div className="flex gap-2">
          <Link
            href="/staff"
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
          >
            Back to Staff List
          </Link>
          <button
            type="button"
            onClick={() => {
              setSuccess(false);
              setCreatedUsername(null);
            }}
            className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm hover:bg-slate-50"
          >
            Add Another
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/staff" className="text-sm text-slate-500 hover:text-slate-700 mb-1 inline-block">
          ← Staff List
        </Link>
        <h1 className="text-xl font-bold text-slate-900">Add Staff</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Create a new staff account
        </p>
      </div>

      <form onSubmit={handleSubmit} className="max-w-xl space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Name *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
            placeholder="Full name"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Mobile</label>
          <input
            type="text"
            inputMode="tel"
            autoComplete="tel"
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
            placeholder="03XX XXXXXXX"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Role *</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
          >
            {ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Salary (Monthly)</label>
          <input
            type="number"
            value={salary}
            onChange={(e) => setSalary(e.target.value)}
            className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
            placeholder="0"
            min={0}
            step={100}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Daily Bonus</label>
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={dailyBonus}
            onChange={(e) => setDailyBonus(e.target.value)}
            className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
            placeholder="0"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Username (optional)</label>
          <p className="text-xs text-slate-500 mb-1.5">
            Leave empty to auto-assign from name (e.g. <span className="font-mono">ahmadali01</span>, unique per shop).
          </p>
          <input
            type="text"
            value={usernameOverride}
            onChange={(e) => setUsernameOverride(e.target.value)}
            className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
            placeholder="Override only if you need a custom login"
            autoComplete="off"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">PIN / Password *</label>
          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
            placeholder="Min 6 characters"
            minLength={6}
          />
        </div>

        <div className="flex gap-2 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save Staff"}
          </button>
          <Link
            href="/staff"
            className="px-4 py-2.5 rounded-lg border border-slate-200 text-slate-700 text-sm hover:bg-slate-50"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
