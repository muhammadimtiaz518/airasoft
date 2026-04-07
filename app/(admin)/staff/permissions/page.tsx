"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { SHOP_PERMISSION_GROUPS } from "@/config/staff-permission-catalog";
import {
  defaultStaffUiPermissions,
  type StaffUiPermissions,
} from "@/lib/staff-ui-permissions-shared";

type PermState = Record<string, boolean>;

export default function StaffPermissionsPage() {
  const [data, setData] = useState<PermState>({});
  const [uiFeature, setUiFeature] = useState<StaffUiPermissions>(() => defaultStaffUiPermissions());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingUi, setSavingUi] = useState(false);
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
      setData(typeof sp === "object" && sp !== null ? { ...(sp as PermState) } : {});
      const ui = json.staffUiFeatureControl;
      if (ui && typeof ui === "object" && !Array.isArray(ui)) {
        setUiFeature({ ...defaultStaffUiPermissions(), ...(ui as Partial<StaffUiPermissions>) });
      } else {
        setUiFeature(defaultStaffUiPermissions());
      }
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

  const setUi = (key: keyof StaffUiPermissions, value: boolean) => {
    setUiFeature((prev) => ({ ...prev, [key]: value }));
  };

  const handleSaveUi = async () => {
    setSavingUi(true);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          section: "staffUiFeatureControl",
          data: uiFeature,
        }),
      });
      if (!res.ok) throw new Error("Failed to save");
      showToast("Staff app visibility saved", "success");
    } catch {
      showToast("Failed to save staff app visibility", "error");
    } finally {
      setSavingUi(false);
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
    <div className="space-y-8 max-w-5xl">
      <div>
        <Link href="/staff" className="text-sm text-slate-500 hover:text-slate-700 mb-1 inline-block">
          Back to Staff
        </Link>
        <h1 className="text-xl font-bold text-slate-900">Staff Permissions</h1>
        <p className="text-sm text-slate-500 mt-0.5 max-w-2xl">
          Shop-wide defaults for what staff roles can do. Per-user overrides are on each staff profile. Global
          master switches (POS, price visibility, etc.) are under{" "}
          <Link href="/settings" className="text-slate-700 underline font-medium">
            Settings → System
          </Link>
          .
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

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm max-w-3xl">
        <h2 className="text-lg font-semibold text-slate-900 mb-1 border-b border-slate-100 pb-2">
          Staff app visibility
        </h2>
        <p className="text-sm text-slate-500 mb-5">
          Control what appears on staff phones for cashiers and sales roles. Owners and shop admins always see
          everything.
        </p>
        <div className="space-y-4">
          <label className="flex items-center justify-between gap-4 rounded-lg border border-slate-100 bg-slate-50/80 px-4 py-3">
            <span>
              <span className="text-sm font-medium text-slate-800">Enable POS (Start Sale)</span>
              <span className="block text-xs text-slate-500 mt-0.5">“Start a sale” on the staff home screen</span>
            </span>
            <input
              type="checkbox"
              checked={uiFeature.canSell}
              onChange={(e) => setUi("canSell", e.target.checked)}
              className="h-5 w-5 rounded border-slate-300 shrink-0"
            />
          </label>
          <label className="flex items-center justify-between gap-4 rounded-lg border border-slate-100 bg-slate-50/80 px-4 py-3">
            <span>
              <span className="text-sm font-medium text-slate-800">Enable History</span>
              <span className="block text-xs text-slate-500 mt-0.5">Sales list / invoice history shortcut</span>
            </span>
            <input
              type="checkbox"
              checked={uiFeature.canViewHistory}
              onChange={(e) => setUi("canViewHistory", e.target.checked)}
              className="h-5 w-5 rounded border-slate-300 shrink-0"
            />
          </label>
          <label className="flex items-center justify-between gap-4 rounded-lg border border-slate-100 bg-slate-50/80 px-4 py-3">
            <span>
              <span className="text-sm font-medium text-slate-800">Enable Reports</span>
              <span className="block text-xs text-slate-500 mt-0.5">Profit and analytics-style report APIs</span>
            </span>
            <input
              type="checkbox"
              checked={uiFeature.canViewReports}
              onChange={(e) => setUi("canViewReports", e.target.checked)}
              className="h-5 w-5 rounded border-slate-300 shrink-0"
            />
          </label>
          <label className="flex items-center justify-between gap-4 rounded-lg border border-slate-100 bg-slate-50/80 px-4 py-3">
            <span>
              <span className="text-sm font-medium text-slate-800">Show cost price</span>
              <span className="block text-xs text-slate-500 mt-0.5">
                Staff see purchase/cost next to sale price in POS and product APIs (owners always see cost)
              </span>
            </span>
            <input
              type="checkbox"
              checked={uiFeature.canViewCostPrice}
              onChange={(e) => setUi("canViewCostPrice", e.target.checked)}
              className="h-5 w-5 rounded border-slate-300 shrink-0"
            />
          </label>
        </div>
        <button
          type="button"
          onClick={() => void handleSaveUi()}
          disabled={savingUi}
          className="mt-5 px-5 py-2.5 rounded-lg bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 disabled:opacity-50"
        >
          {savingUi ? "Saving…" : "Save staff app visibility"}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {SHOP_PERMISSION_GROUPS.map((group) => (
          <div
            key={group.id}
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col"
          >
            <h2 className="text-lg font-semibold text-slate-900 mb-4 border-b border-slate-100 pb-2">
              {group.title}
            </h2>
            <div className="space-y-3 flex-1">
              {group.fields.map((opt) => (
                <label
                  key={opt.key}
                  className={`flex items-start gap-3 cursor-pointer rounded-lg p-2 -m-2 ${
                    opt.highlight ? "bg-amber-50/80 border border-amber-100" : ""
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={!!data[opt.key]}
                    onChange={(e) => setLocal(opt.key, e.target.checked)}
                    className="mt-1 rounded border-slate-300"
                  />
                  <span>
                    <span className="text-sm font-medium text-slate-800">{opt.label}</span>
                    {opt.description ? (
                      <span className="block text-xs text-slate-500 mt-0.5">{opt.description}</span>
                    ) : null}
                  </span>
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => void handleSave()}
        disabled={saving}
        className="px-5 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save permissions"}
      </button>
    </div>
  );
}
