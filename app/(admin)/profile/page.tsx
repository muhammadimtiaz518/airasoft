"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useStaffFeaturePermissions } from "@/components/staff/StaffFeaturePermissionsProvider";

export default function ProfilePage() {
  const router = useRouter();
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { permissions } = useStaffFeaturePermissions();
  const [history, setHistory] = useState<
    { id: number; type: string; title: string; message: string; createdAt: string }[]
  >([]);

  useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        setName(d?.name?.trim() || d?.username || null);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    const loadHistory = async () => {
      try {
        const res = await fetch("/api/shop/push-control", { credentials: "include" });
        if (!res.ok) return;
        const data = await res.json();
        if (!active) return;
        setHistory(Array.isArray(data?.notifications) ? data.notifications.slice().reverse() : []);
      } catch {
        // no-op
      }
    };
    void loadHistory();
    const id = window.setInterval(() => {
      void loadHistory();
    }, 10000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, []);

  const logout = async () => {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
      router.replace("/login");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-full bg-white px-4 py-6">
      <h1 className="text-lg font-semibold text-slate-900">Profile</h1>
      <p className="mt-4 text-sm text-slate-600">{name || "Staff"}</p>
      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm space-y-1">
        <p className="font-semibold text-slate-800">Permissions</p>
        <p>{permissions?.pos !== false ? "✔ POS Access" : "❌ POS Disabled"}</p>
        <p>{permissions?.pos !== false ? "✔ Scan Barcode" : "❌ Scan Disabled"}</p>
        <p>{permissions?.discount !== false ? "✔ Discount Enabled" : "❌ Discount Disabled"}</p>
        <p>{permissions?.priceView !== false ? "✔ View sale price" : "❌ Sale price restricted"}</p>
        <p>{permissions?.productEdit !== false || permissions?.stockEdit !== false ? "✔ Edit products" : "❌ Product edit off"}</p>
      </div>
      <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3">
        <p className="text-sm font-semibold text-slate-800 mb-2">Admin Notification History</p>
        <div className="space-y-2 max-h-60 overflow-auto">
          {history.length === 0 ? (
            <p className="text-xs text-slate-500">No admin messages yet.</p>
          ) : (
            history.map((n) => (
              <div key={n.id} className="rounded-lg border border-slate-100 bg-slate-50 px-2 py-2">
                <p className="text-xs uppercase text-slate-500">{n.type}</p>
                <p className="text-sm font-medium text-slate-900">{n.title}</p>
                <p className="text-sm text-slate-700">{n.message}</p>
              </div>
            ))
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={logout}
        disabled={busy}
        className="mt-6 w-full min-h-[48px] rounded-xl bg-slate-900 text-white font-semibold text-sm disabled:opacity-50"
      >
        {busy ? "Signing out..." : "Log out"}
      </button>
    </div>
  );
}
