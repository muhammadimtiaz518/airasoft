"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  fullStaffFeaturePermissions,
  STAFF_FEATURE_KEYS,
  type StaffFeaturePermissions,
} from "@/lib/staff-feature-permissions-shared";
import {
  defaultStaffPosPermissions,
  type StaffPosPermissions,
} from "@/lib/staff-pos-permissions-shared";
import { USER_PERM_GROUPS } from "@/config/staff-permission-catalog";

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
  staffFeaturePermissions?: unknown;
  staffPosPermissions?: unknown;
};

type PosPermForm = Omit<StaffPosPermissions, "userId">;

function mergePosPos(raw: unknown): PosPermForm {
  const d = defaultStaffPosPermissions();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return d;
  const o = raw as Record<string, unknown>;
  if (typeof o.canSell === "boolean") d.canSell = o.canSell;
  if (typeof o.canViewHistory === "boolean") d.canViewHistory = o.canViewHistory;
  if (typeof o.canGiveDiscount === "boolean") d.canGiveDiscount = o.canGiveDiscount;
  if (typeof o.canViewCostPrice === "boolean") d.canViewCostPrice = o.canViewCostPrice;
  if (typeof o.maxDiscountPercent === "number" && Number.isFinite(o.maxDiscountPercent)) {
    d.maxDiscountPercent = Math.min(100, Math.max(0, o.maxDiscountPercent));
  }
  return d;
}

function mergePerms(raw: unknown): StaffFeaturePermissions {
  const d = fullStaffFeaturePermissions();
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const o = raw as Record<string, unknown>;
    for (const k of STAFF_FEATURE_KEYS) {
      if (typeof o[k] === "boolean") (d as Record<string, boolean>)[k] = o[k] as boolean;
    }
  }
  return d;
}

const ROLES = ["CASHIER", "SALES", "TECHNICIAN", "STAFF", "MANAGER", "OWNER"];

const STAFF_PASSWORD_RESET_ROLES = new Set(["MANAGER", "CASHIER", "SALES", "TECHNICIAN"]);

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
  const [featurePerms, setFeaturePerms] = useState<StaffFeaturePermissions>(fullStaffFeaturePermissions());
  const [posPosPerms, setPosPosPerms] = useState<PosPermForm>(defaultStaffPosPermissions());
  const [syncLogs, setSyncLogs] = useState<
    { id: number; createdAt: string; offlineLocalId: string | null; saleId: number | null; ok: boolean; error: string | null }[]
  >([]);
  const [syncLogsLoading, setSyncLogsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [lastNewPassword, setLastNewPassword] = useState<string | null>(null);
  const [showPasswordPlain, setShowPasswordPlain] = useState(false);
  const [resettingPw, setResettingPw] = useState(false);

  const showFeaturePerms = ["CASHIER", "SALES", "TECHNICIAN", "STAFF"].includes(role);
  const canResetPassword = staff ? STAFF_PASSWORD_RESET_ROLES.has(staff.role) : false;

  const copyAllDetails = async () => {
    if (!staff) return;
    const lines = [
      `Name: ${name.trim() || staff.name || "—"}`,
      `Username: ${staff.username}`,
      staff.phone ? `Mobile: ${staff.phone}` : null,
      `Role: ${role}`,
      lastNewPassword ? `Password: ${lastNewPassword}` : null,
    ].filter((x): x is string => Boolean(x));
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
    } catch {
      /* ignore */
    }
  };

  const handleResetPassword = async () => {
    if (!id || !canResetPassword) return;
    setResettingPw(true);
    setError(null);
    try {
      const res = await fetch(`/api/staff/${id}/reset-password`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "Reset failed");
      setLastNewPassword(data.newPassword);
      setShowPasswordPlain(true);
      setSuccessMessage("Password reset. Copy the new password from the card above.");
      setTimeout(() => setSuccessMessage(null), 6000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset password");
    } finally {
      setResettingPw(false);
    }
  };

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
      setFeaturePerms(mergePerms(data.staffFeaturePermissions));
      setPosPosPerms(mergePosPos(data.staffPosPermissions));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    }
  }, [id]);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  useEffect(() => {
    if (!id || !staff) return;
    let cancelled = false;
    setSyncLogsLoading(true);
    void fetch(`/api/staff/${id}/sync-logs`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data || !Array.isArray(data.logs)) return;
        setSyncLogs(data.logs);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setSyncLogsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, staff?.id]);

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
          ...(showFeaturePerms
            ? { staffFeaturePermissions: featurePerms, staffPosPermissions: posPosPerms }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to update");
      setSuccessMessage("Staff updated successfully.");
      setTimeout(() => setSuccessMessage(null), 4000);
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
          Staff details — {staff?.name || staff?.username}
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          View login, reset password if they forget, and edit role or salary.
        </p>
      </div>

      {staff && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-800">Login & recovery</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Passwords are stored hashed. After a reset, copy the new password once — it is not saved in plain text.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void copyAllDetails()}
              className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Copy all
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">Name</div>
              <div className="mt-1 text-sm text-slate-900">{staff.name?.trim() || "—"}</div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">Role</div>
              <div className="mt-1 text-sm text-slate-900">{staff.role}</div>
            </div>
            <div className="sm:col-span-2">
              <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">Username</div>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm text-slate-900">{staff.username}</span>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(staff.username);
                    } catch {
                      /* ignore */
                    }
                  }}
                  className="rounded px-2 py-0.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100"
                >
                  Copy
                </button>
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">Mobile</div>
              <div className="mt-1 text-sm text-slate-900">{staff.phone ?? "—"}</div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500 uppercase tracking-wide">Password</div>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                {canResetPassword ? (
                  <>
                    <span className="font-mono text-sm text-slate-700">
                      {lastNewPassword
                        ? showPasswordPlain
                          ? lastNewPassword
                          : "•".repeat(Math.min(lastNewPassword.length, 12))
                        : "••••••••"}
                    </span>
                    {lastNewPassword ? (
                      <button
                        type="button"
                        onClick={() => setShowPasswordPlain((v) => !v)}
                        className="text-xs font-medium text-slate-600 underline-offset-2 hover:underline"
                      >
                        {showPasswordPlain ? "Hide" : "Show"}
                      </button>
                    ) : null}
                    {lastNewPassword ? (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(lastNewPassword);
                          } catch {
                            /* ignore */
                          }
                        }}
                        className="rounded px-2 py-0.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50"
                      >
                        Copy
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={resettingPw}
                      onClick={() => void handleResetPassword()}
                      className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                    >
                      {resettingPw ? "Resetting…" : "Reset password"}
                    </button>
                  </>
                ) : (
                  <span className="text-sm text-slate-500">
                    Owner / shop admin accounts use the shop login. Reset is not available here.
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {successMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-800">
          {successMessage}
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
            type="text"
            inputMode="tel"
            autoComplete="tel"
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
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={salary}
            onChange={(e) => setSalary(e.target.value)}
            className="w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200"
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
          />
        </div>

        {showFeaturePerms && (
          <div className="space-y-4">
            <p className="text-sm font-semibold text-slate-800">Per-user permissions</p>
            <p className="text-xs text-slate-500">
              Overrides shop defaults from Staff → Permissions. Global switches live in Settings → System. Owners
              and managers bypass these limits.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {USER_PERM_GROUPS.map((group) => (
                <div
                  key={group.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2"
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{group.title}</p>
                  {group.fields.map(({ key, label, highlight }) => (
                    <label
                      key={key}
                      className={`flex items-start gap-3 cursor-pointer rounded-md p-1 -m-1 ${
                        highlight ? "bg-amber-50/90 border border-amber-100" : ""
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={!!(featurePerms as Record<string, boolean>)[key]}
                        onChange={(e) =>
                          setFeaturePerms((prev) => ({
                            ...prev,
                            [key]: e.target.checked,
                            ...(key === "productEdit" ? { stockEdit: e.target.checked } : {}),
                          }))
                        }
                        className="h-4 w-4 mt-0.5 rounded border-slate-300"
                      />
                      <span className="text-sm text-slate-700">{label}</span>
                    </label>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        {showFeaturePerms && (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
            <div>
              <p className="text-sm font-semibold text-slate-800">Mobile POS (this user)</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Applies to the staff mobile app. Shop-wide toggles still apply (e.g. global “allow sell”).
                Managers and owners bypass these limits on their own logins.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ["canSell", "Can use POS / sell"],
                  ["canViewHistory", "Can view sales history"],
                  ["canGiveDiscount", "Can apply discounts"],
                  ["canViewCostPrice", "Can see cost on POS"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!posPosPerms[key]}
                    onChange={(e) =>
                      setPosPosPerms((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                    className="h-4 w-4 mt-0.5 rounded border-slate-300"
                  />
                  <span className="text-sm text-slate-700">{label}</span>
                </label>
              ))}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Max discount (% of sale subtotal)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                value={posPosPerms.maxDiscountPercent}
                onChange={(e) => {
                  const n = parseInt(e.target.value, 10);
                  setPosPosPerms((prev) => ({
                    ...prev,
                    maxDiscountPercent: Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0,
                  }));
                }}
                className="w-32 px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
              <p className="text-xs text-slate-500 mt-1">0–100. Ignored if “Can apply discounts” is off.</p>
            </div>
          </div>
        )}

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

      {staff && showFeaturePerms ? (
        <div className="max-w-xl rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-semibold text-slate-800">Offline POS sync log</h2>
          <p className="text-xs text-slate-500">
            Sales created offline on this user&apos;s device appear here after they sync to the server.
          </p>
          {syncLogsLoading ? (
            <p className="text-sm text-slate-500">Loading…</p>
          ) : syncLogs.length === 0 ? (
            <p className="text-sm text-slate-500">No sync events yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 border border-slate-100 rounded-lg overflow-hidden text-sm">
              {syncLogs.slice(0, 25).map((log) => (
                <li key={log.id} className="px-3 py-2 flex flex-col gap-0.5 bg-white">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded ${
                        log.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800"
                      }`}
                    >
                      {log.ok ? "Synced" : "Failed"}
                    </span>
                    <span className="text-slate-500 text-xs">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                  {log.saleId != null ? (
                    <span className="text-slate-700">Sale #{log.saleId}</span>
                  ) : null}
                  {log.offlineLocalId ? (
                    <span className="text-xs font-mono text-slate-500">Local {log.offlineLocalId}</span>
                  ) : null}
                  {log.error ? <span className="text-xs text-rose-600">{log.error}</span> : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
