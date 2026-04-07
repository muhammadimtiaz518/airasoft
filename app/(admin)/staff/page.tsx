"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { SendStaffPushModal } from "@/components/staff/SendStaffPushModal";

type Staff = {
  id: number;
  username: string;
  name: string | null;
  phone: string | null;
  role: string;
  status: string;
  dailySalary: number | null;
  monthlySalary: number | null;
  dailyAllowance: number | null;
};

const STAFF_PASSWORD_RESET_ROLES = new Set(["MANAGER", "CASHIER", "SALES", "TECHNICIAN"]);

function CopyUsernameButton({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setOk(true);
      setTimeout(() => setOk(false), 2000);
    } catch {
      /* ignore */
    }
  };
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void onCopy();
      }}
      className="ml-1.5 shrink-0 rounded px-2 py-0.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100"
    >
      {ok ? "Copied" : "Copy"}
    </button>
  );
}

const ROLE_LABELS: Record<string, string> = {
  OWNER: "Owner",
  SHOP_ADMIN: "Shop admin",
  MANAGER: "Manager",
  CASHIER: "Cashier",
  TECHNICIAN: "Technician",
  SALES: "Sales",
};

function formatCurrency(val: number | null): string {
  if (val == null || !Number.isFinite(val)) return "—";
  return val.toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

const PUSH_SEND_ROLES = new Set(["OWNER", "MANAGER", "SHOP_ADMIN"]);

export default function StaffPage() {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showPushModal, setShowPushModal] = useState(false);
  const [canSendPush, setCanSendPush] = useState(false);
  const [resetReveal, setResetReveal] = useState<{
    username: string;
    name: string | null;
    newPassword: string;
  } | null>(null);
  const [resettingId, setResettingId] = useState<number | null>(null);

  const fetchStaff = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/staff", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setStaff(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load staff");
      setStaff([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/auth/me", { credentials: "include" });
        const me = await res.json().catch(() => null);
        if (!cancelled && me?.role && PUSH_SEND_ROLES.has(me.role)) {
          setCanSendPush(true);
        }
      } catch {
        if (!cancelled) setCanSendPush(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const salaryDisplay = (s: Staff) => {
    if (s.monthlySalary != null) return formatCurrency(s.monthlySalary);
    if (s.dailySalary != null) return formatCurrency(s.dailySalary);
    return "—";
  };

  const handleResetPassword = async (e: React.MouseEvent, s: Staff) => {
    e.preventDefault();
    e.stopPropagation();
    if (!STAFF_PASSWORD_RESET_ROLES.has(s.role)) return;
    setResettingId(s.id);
    setError(null);
    try {
      const res = await fetch(`/api/staff/${s.id}/reset-password`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "Reset failed");
      setResetReveal({
        username: data.username,
        name: data.name ?? null,
        newPassword: data.newPassword,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset password");
    } finally {
      setResettingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Staff List</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage staff accounts, roles and permissions
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canSendPush && (
            <button
              type="button"
              onClick={() => setShowPushModal(true)}
              className="inline-flex items-center px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50"
            >
              Send notification
            </button>
          )}
          <Link
            href="/staff/new"
            className="inline-flex items-center px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
          >
            + Add Staff
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-4 py-3 font-medium text-slate-600">Staff Name</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Username</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Login</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Role</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Mobile</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Salary</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Status</th>
              <th className="w-28 px-4 py-3 font-medium text-slate-600">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                  Loading…
                </td>
              </tr>
            ) : staff.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                  No staff yet. Add your first staff member.
                </td>
              </tr>
            ) : (
              staff.map((s) => (
                <tr key={s.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-800">
                    {s.name || s.username}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    <span className="inline-flex items-center gap-0.5 flex-wrap">
                      <span className="font-mono text-xs sm:text-sm">{s.username}</span>
                      <CopyUsernameButton text={s.username} />
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {STAFF_PASSWORD_RESET_ROLES.has(s.role) ? (
                      <button
                        type="button"
                        disabled={resettingId === s.id}
                        onClick={(e) => void handleResetPassword(e, s)}
                        className="text-xs font-medium text-slate-700 rounded-lg border border-slate-200 bg-white px-2.5 py-1 hover:bg-slate-50 disabled:opacity-50"
                      >
                        {resettingId === s.id ? "…" : "Reset password"}
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400" title="Use shop owner tools for owner accounts">
                        —
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {ROLE_LABELS[s.role] ?? s.role}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{s.phone ?? "—"}</td>
                  <td className="px-4 py-3 text-right text-slate-600">
                    {salaryDisplay(s)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                        s.status === "ACTIVE"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {s.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/staff/${s.id}`}
                      className="text-slate-600 hover:text-slate-900 text-sm font-medium"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {resetReveal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-pw-title"
          onClick={() => setResetReveal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="reset-pw-title" className="text-lg font-semibold text-slate-900">
              New password (show once)
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {resetReveal.name ? `${resetReveal.name} · ` : null}
              <span className="font-mono">{resetReveal.username}</span>
            </p>
            <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 font-mono text-sm text-slate-900 break-all">
              {resetReveal.newPassword}
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Copy and share securely. This password is not stored in plain text and won&apos;t appear again after you close this dialog.
            </p>
            <div className="mt-5 flex flex-wrap gap-2 justify-end">
              <button
                type="button"
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(resetReveal.newPassword);
                  } catch {
                    /* ignore */
                  }
                }}
              >
                Copy password
              </button>
              <button
                type="button"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                onClick={() => setResetReveal(null)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {showPushModal && (
        <SendStaffPushModal
          staff={staff
            .filter((s) => s.status === "ACTIVE")
            .map((s) => ({
              id: s.id,
              username: s.username,
              name: s.name,
              role: s.role,
            }))}
          onClose={() => setShowPushModal(false)}
        />
      )}
    </div>
  );
}
