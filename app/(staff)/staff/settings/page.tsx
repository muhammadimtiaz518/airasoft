"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, LogOut } from "lucide-react";

type Me = {
  name?: string | null;
  username?: string | null;
  role?: string | null;
  currentShopId?: number | null;
};

const GLASS =
  "rounded-[22px] border border-white/[0.12] bg-white/[0.07] backdrop-blur-xl backdrop-saturate-150 shadow-[0_8px_32px_-8px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.14)]";

export default function StaffSettingsPage() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/auth/me", { credentials: "include", cache: "no-store" });
      const data = r.ok ? ((await r.json()) as Me | null) : null;
      setMe(data);
    } catch {
      setMe(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const displayName = me?.name?.trim() || me?.username?.trim() || "—";
  const role = me?.role?.trim() || "—";
  const shopId = me?.currentShopId;

  const onLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    } catch {
      /* still clear client */
    }
    router.replace("/login");
    router.refresh();
  };

  return (
    <div className="min-h-[100dvh] relative overflow-x-hidden text-white pb-10">
      <div className="pointer-events-none fixed inset-0 bg-[#070512]" />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#1e0b3a] via-[#0a1535] to-[#042a2e]" />
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_110%_75%_at_50%_-15%,rgba(139,92,246,0.35),transparent_58%)]" />

      <div className="relative max-w-lg mx-auto px-4 pt-6 pb-8">
        <header className="flex items-center gap-3 mb-8">
          <button
            type="button"
            onClick={() => router.push("/staff/dashboard")}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.09] backdrop-blur-2xl text-white shadow-[0_0_20px_-6px_rgba(139,92,246,0.4),inset_0_1px_0_rgba(255,255,255,0.15)] transition-all duration-300 active:scale-[0.95] hover:bg-white/[0.14]`}
            aria-label="Back to dashboard"
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={2} />
          </button>
          <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
        </header>

        {loading ? (
          <div className={`${GLASS} p-8 animate-pulse space-y-4`}>
            <div className="h-4 w-3/4 rounded bg-white/10" />
            <div className="h-4 w-1/2 rounded bg-white/10" />
            <div className="h-4 w-2/3 rounded bg-white/10" />
          </div>
        ) : (
          <div className={`${GLASS} p-6 space-y-5`}>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/40">Staff name</p>
              <p className="mt-1 text-lg font-semibold text-white">{displayName}</p>
            </div>
            <div className="h-px bg-white/10" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/40">Role</p>
              <p className="mt-1 text-sm font-semibold uppercase tracking-wider text-cyan-200/90">{role}</p>
            </div>
            <div className="h-px bg-white/10" />
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/40">Shop ID</p>
              <p className="mt-1 font-mono text-sm text-white/80">
                {shopId != null ? `SHOP${shopId}` : "—"}
              </p>
            </div>

            <button
              type="button"
              disabled={loggingOut}
              onClick={() => void onLogout()}
              className="mt-4 w-full flex items-center justify-center gap-2 rounded-2xl border border-rose-400/35 bg-rose-500/[0.15] py-3.5 text-sm font-semibold text-rose-100 backdrop-blur-xl shadow-[0_0_24px_-8px_rgba(244,63,94,0.35)] transition-all duration-300 hover:bg-rose-500/[0.22] active:scale-[0.95] disabled:opacity-60"
            >
              <LogOut className="h-4 w-4" strokeWidth={2} />
              {loggingOut ? "Signing out…" : "Log out"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
