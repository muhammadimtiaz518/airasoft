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
  const [username, setUsername] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const generateUsername = () => {
    const base = name.trim() || mobile.replace(/\D/g, "").slice(-6) || "staff";
    const clean = base.toLowerCase().replace(/\s+/g, ".").replace(/[^a-z0-9.]/g, "");
    return clean || "staff" + Date.now().toString(36);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const uname = username.trim() || generateUsername();
    const password = pin.trim() || "123456";
    if (password.length < 6) {
      setError("PIN/Password must be at least 6 characters");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          username: uname,
          password,
          name: name.trim() || null,
          phone: mobile.trim() || null,
          role,
          monthlySalary: salary ? parseFloat(salary) : null,
          dailyAllowance: dailyBonus ? parseFloat(dailyBonus) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create staff");
      setSuccess(true);
      setName("");
      setMobile("");
      setSalary("");
      setDailyBonus("");
      setPin("");
      setUsername("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  if (success) {
    return (
      <div className="space-y-6">
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-800">
          Staff added successfully.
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
            onClick={() => setSuccess(false)}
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
            type="tel"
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
            type="number"
            value={dailyBonus}
            onChange={(e) => setDailyBonus(e.target.value)}
            className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
            placeholder="0"
            min={0}
            step={10}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Username (Login)</label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
            placeholder="Auto-generated if empty"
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
