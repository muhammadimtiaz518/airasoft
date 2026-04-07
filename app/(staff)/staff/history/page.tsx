"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Receipt } from "lucide-react";
import { isStaff } from "@/lib/staff-mode";

type Row = { id: number; date: string; totalAmount: number; paymentMethod: string };

function money(n: number) {
  return (Number.isFinite(n) ? n : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

function fmtDate(s: string) {
  try {
    return new Date(s).toLocaleString("en-PK", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return s;
  }
}

export default function StaffHistoryPage() {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const me = await fetch("/api/auth/me", { credentials: "include", cache: "no-store" });
      const meJson = me.ok ? await me.json() : null;
      const r = typeof meJson?.role === "string" ? meJson.role : null;

      if (r && !isStaff(r)) {
        router.replace("/sales");
        return;
      }

      const res = await fetch("/api/sales/history", { credentials: "include", cache: "no-store" });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setError(typeof j.error === "string" ? j.error : "Could not load history");
        setRows([]);
        return;
      }
      const data = await res.json();
      setRows(Array.isArray(data) ? data : []);
    } catch {
      setError("Network error");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="min-h-[100dvh] bg-slate-950 text-white pb-[calc(5rem+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-slate-950/90 backdrop-blur-xl px-4 py-4 flex items-center gap-3">
        <Link
          href="/staff/dashboard"
          className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 border border-white/10 active:scale-95 transition"
          aria-label="Back"
        >
          <ArrowLeft className="h-6 w-6" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold truncate">Sales history</h1>
          <p className="text-xs text-white/50">Date · Total · Payment</p>
        </div>
      </header>

      <div className="px-4 pt-4 space-y-3 max-w-lg mx-auto">
        {error ? (
          <div className="rounded-2xl bg-rose-500/15 border border-rose-400/30 px-4 py-3 text-sm text-rose-100">
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="space-y-3 animate-pulse">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-[72px] rounded-2xl bg-white/5" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="text-center text-white/45 py-16 text-sm">No sales yet.</p>
        ) : (
          <ul className="space-y-3">
            {rows.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/staff/history/${s.id}`}
                  className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.07] px-4 py-4 active:scale-[0.99] transition min-h-[72px]"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-violet-500/25 text-violet-200">
                    <Receipt className="h-6 w-6" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] text-white/55">{fmtDate(s.date)}</p>
                    <p className="text-lg font-bold text-white tabular-nums mt-0.5">Rs {money(s.totalAmount)}</p>
                    <p className="text-xs text-emerald-300/90 font-medium mt-1">{s.paymentMethod || "Cash"}</p>
                  </div>
                  <span className="text-white/35 text-sm shrink-0">View</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
