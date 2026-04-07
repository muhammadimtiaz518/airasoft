"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Bell, LogOut, UserRound } from "lucide-react";
import { useStaffPosPermissions } from "@/components/staff/StaffPosPermissionsProvider";

type Me = {
  name?: string | null;
  username?: string;
  role?: string;
  shop?: { name?: string | null };
};

export default function StaffProfilePage() {
  const router = useRouter();
  const { permissions: posPerms, loading: posLoading } = useStaffPosPermissions();
  const [me, setMe] = useState<Me | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void fetch("/api/auth/me", { credentials: "include", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setMe(d && typeof d === "object" ? d : null))
      .catch(() => setMe(null));
  }, []);

  const displayName = me?.name?.trim() || me?.username || "Staff";
  const shopName = me?.shop?.name?.trim();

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
    <div className="min-h-[100dvh] bg-[#070512] text-white pb-[calc(5rem+env(safe-area-inset-bottom))]">
      <div className="sticky top-0 z-10 border-b border-white/10 bg-[#070512]/90 backdrop-blur-xl px-4 py-4 flex items-center gap-3">
        <Link
          href="/staff/dashboard"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5"
          aria-label="Back"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex items-center gap-2 min-w-0">
          <UserRound className="h-5 w-5 text-violet-300 shrink-0" />
          <h1 className="text-lg font-semibold truncate">Profile</h1>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-4">
        <div className="rounded-2xl border border-white/12 bg-white/[0.06] p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/45">Signed in as</p>
          <p className="mt-2 text-xl font-semibold text-white">{displayName}</p>
          {me?.username ? (
            <p className="mt-1 text-sm text-white/55 font-mono">@{me.username}</p>
          ) : null}
          {shopName ? <p className="mt-3 text-sm text-white/70">{shopName}</p> : null}
        </div>

        <Link
          href="/staff/notifications"
          className="flex items-center justify-between rounded-2xl border border-white/12 bg-white/[0.05] px-4 py-4 active:scale-[0.99] transition"
        >
          <span className="flex items-center gap-3">
            <Bell className="h-5 w-5 text-cyan-300" />
            <span className="font-medium">Alerts</span>
          </span>
          <span className="text-white/40 text-sm">→</span>
        </Link>

        <div className="rounded-2xl border border-white/12 bg-white/[0.04] p-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/45">POS access</p>
          {posLoading ? (
            <p className="text-sm text-white/50">Loading permissions…</p>
          ) : (
            <ul className="text-sm text-white/80 space-y-1.5">
              <li>{posPerms?.canSell !== false ? "• Can sell (POS)" : "• POS disabled"}</li>
              <li>{posPerms?.canViewHistory !== false ? "• Can view history" : "• History hidden"}</li>
              <li>{posPerms?.canGiveDiscount !== false ? "• Discounts allowed" : "• No discounts"}</li>
              <li>{posPerms?.canViewCostPrice ? "• Cost price visible" : "• Cost price hidden"}</li>
            </ul>
          )}
        </div>

        <button
          type="button"
          onClick={() => void logout()}
          disabled={busy}
          className="w-full flex items-center justify-center gap-2 rounded-2xl border border-rose-400/35 bg-rose-500/15 py-4 text-sm font-semibold text-rose-100 disabled:opacity-50"
        >
          <LogOut className="h-4 w-4" />
          {busy ? "Signing out…" : "Log out"}
        </button>
      </div>
    </div>
  );
}
