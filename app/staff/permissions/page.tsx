"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type PermState = Record<string, boolean>;

const ENABLE_OPTIONS: { key: string; label: string }[] = [
  { key: "allowStaffPosSale", label: "POS access" },
  { key: "allowStaffUsedPhonePurchase", label: "Used phone purchase" },
  { key: "allowStaffStockAudit", label: "Stock audit" },
  { key: "allowStaffTaskAssignment", label: "Tasks" },
  { key: "allowStaffTaskAccess", label: "View assigned tasks" },
];

const DISABLE_OPTIONS: { key: string; label: string }[] = [
  { key: "allowInvoiceDelete", label: "Delete invoice" },
  { key: "allowInventoryEdit", label: "Edit stock" },
  { key: "allowProductEdit", label: "Edit products" },
  { key: "allowProductDelete", label: "Delete products" },
  { key: "allowIMEIEdit", label: "Edit IMEI" },
];

export default function StaffPermissionsPage() {
  const [data, setData] = useState<PermState>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: string } | null>(null);

  const showToast = (message: string, type: string) => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/settings", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch");
      const json = await res.json();
      const sp = json.staffPermissions ?? {};
      setData(typeof sp === "object" ? sp : {});
    } catch {
      setData({});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const setLocal = (key: string, value: boolean) => {
    setData((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          section: "staffPermissions",
          data,
        }),
      });
      if (!res.ok) throw new Error("Failed to save");
      showToast("Permissions saved", "success");
    } catch {
      showToast("Failed to save permissions", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <h1 className="text-xl font-bold text-slate-900">Staff Permissions</h1>
        <div className="h-48 rounded bg-slate-100 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/staff" className="text-sm text-slate-500 hover:text-slate-700 mb-1 inline-block">
          Back to Staff
        </Link>
        <h1 className="text-xl font-bold text-slate-900">Staff Permissions</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Owner can enable or disable staff access to features
        </p>
      </div>

      {toast && (
        <div
          className={
            toast.type === "success"
              ? "rounded-lg px-4 py-2 text-sm font-medium bg-emerald-100 text-emerald-800"
              : "rounded-lg px-4 py-2 text-sm font-medium bg-rose-100 text-rose-800"
          }
        >
          {toast.message}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Enable for Staff</h2>
          <div className="space-y-3">
            {ENABLE_OPTIONS.map((opt) => (
              <label key={opt.key} className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!data[opt.key]}
                  onChange={(e) => setLocal(opt.key, e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span className="text-sm text-slate-700">{opt.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Disable for Staff</h2>
          <p className="text-xs text-slate-500 mb-3">
            When enabled, staff can perform these actions. Keep disabled to restrict.
          </p>
          <div className="space-y-3">
            {DISABLE_OPTIONS.map((opt) => (
              <label key={opt.key} className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!data[opt.key]}
                  onChange={(e) => setLocal(opt.key, e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span className="text-sm text-slate-700">{opt.label}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      <button
        onClick={handleSave}
        disabled={saving}
        className="px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
      >
        {saving ? "Saving..." : "Save Permissions"}
      </button>
    </div>
  );
}
