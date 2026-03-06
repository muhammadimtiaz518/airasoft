"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

type Staff = {
  id: number;
  username: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  role: string;
  status: string;
  monthlySalary: number | null;
  dailyAllowance: number | null;
};

const ROLES = ["CASHIER", "SALES", "TECHNICIAN", "MANAGER", "OWNER"];

export default function StaffEditPage() {
  const params = useParams();
  const id = params?.id as string;
  const [staff, setStaff] = useState<Staff | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState("CASHIER");
  const [status, setStatus] = useState("ACTIVE");
  const [salary, setSalary] = useState("");
  const [dailyBonus, setDailyBonus] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const fetchStaff = useCallback(async () => {
    if (!id) return;
    try {
      const res = await fetch(`/api/staff/${id}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setStaff(data);
      setName(data.name ?? "");
      setPhone(data.phone ?? "");
      setRole(data.role ?? "CASHIER");
      setStatus(data.status ?? "ACTIVE");
      setSalary(data.monthlySalary != null ? String(data.monthlySalary) : "");
      setDailyBonus(data.dailyAllowance != null ? String(data.dailyAllowance) : "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    }
  }, [id]);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/staff/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: name.trim() || null,
          phone: phone.trim() || null,
          role,
          status,
          monthlySalary: salary ? parseFloat(salary) : null,
          dailyAllowance: dailyBonus ? parseFloat(dailyBonus) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to update");
      setSuccess(true);
      fetchStaff();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  if (!staff && !error) {
    return (
      <div className="p-8 text-center text-slate-500">Loading…</div>
    );
  }

  if (error && !staff) {
    return (
      <div className="space-y-4">
        <Link href="/staff" className="text-sm text-slate-500 hover:text-slate-700">
          ← Staff List
        </Link>
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-rose-700">
          {error}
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
        <h1 className="text-xl font-bold text-slate-900">
          Edit Staff — {staff?.name || staff?.username}
        </h1>
      </div>

      {success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-800">
          Staff updated successfully.
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSave} className="max-w-xl space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Mobile</label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Role</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
          >
            <option value="ACTIVE">Active</option>
            <option value="DISABLED">Disabled</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Salary (Monthly)</label>
          <input
            type="number"
            value={salary}
            onChange={(e) => setSalary(e.target.value)}
            className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
            min={0}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Daily Bonus</label>
          <input
            type="number"
            value={dailyBonus}
            onChange={(e) => setDailyBonus(e.target.value)}
            className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
            min={0}
          />
        </div>
        <div className="flex gap-2 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save"}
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
