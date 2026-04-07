"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, TrendingUp } from "lucide-react";

type Payload = {
  today: { amount: number; count: number };
  month: { amount: number; count: number };
  ranking: { place: number | null; of: number };
};

function fmt(n: number) {
  return (Number.isFinite(n) ? n : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

export default function StaffPerformancePage() {
  const [data, setData] = useState<Payload | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/staff/me-performance", { credentials: "include" });
      if (!r.ok) {
        setErr("Could not load performance.");
        return;
      }
      setData(await r.json());
      setErr(null);
    } catch {
      setErr("Network error.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="min-h-[100dvh] bg-[#070512] text-white">
      <div className="sticky top-0 z-10 border-b border-white/10 bg-[#070512]/90 backdrop-blur-xl px-4 py-4 flex items-center gap-3">
        <Link
          href="/staff/dashboard"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5"
          aria-label="Back"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex items-center gap-2 min-w-0">
          <TrendingUp className="h-5 w-5 text-emerald-300 shrink-0" />
          <h1 className="text-lg font-semibold truncate">Performance</h1>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-4 pb-24">
        {err ? <p className="text-sm text-rose-300">{err}</p> : null}
        {!data && !err ? <p className="text-sm text-white/50">Loading…</p> : null}
        {data ? (
          <>
            <div className="rounded-[22px] border border-white/12 bg-white/[0.07] p-5 backdrop-blur-xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/40">Today</p>
              <p className="mt-2 text-3xl font-bold tabular-nums">Rs {fmt(data.today.amount)}</p>
              <p className="mt-1 text-sm text-white/55">{data.today.count} sale(s)</p>
            </div>
            <div className="rounded-[22px] border border-white/12 bg-white/[0.07] p-5 backdrop-blur-xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/40">
                This month
              </p>
              <p className="mt-2 text-3xl font-bold tabular-nums">Rs {fmt(data.month.amount)}</p>
              <p className="mt-1 text-sm text-white/55">{data.month.count} invoice(s)</p>
            </div>
            <div className="rounded-[22px] border border-violet-400/25 bg-violet-500/[0.12] p-5 backdrop-blur-xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-violet-200/80">
                Shop ranking
              </p>
              <p className="mt-2 text-2xl font-bold">
                {data.ranking.place != null && data.ranking.of > 0
                  ? `#${data.ranking.place} of ${data.ranking.of}`
                  : "—"}
              </p>
              <p className="mt-1 text-xs text-white/55">By sales amount this calendar month</p>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
