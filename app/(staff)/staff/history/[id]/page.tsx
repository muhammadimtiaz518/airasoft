"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { isStaff } from "@/lib/staff-mode";

type Item = { label: string; quantity: number; lineTotal: number };

type Receipt = {
  id: number;
  date: string;
  totalAmount: number;
  paidAmount: number;
  paymentMethod: string;
  items: Item[];
};

function money(n: number) {
  return (Number.isFinite(n) ? n : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

function fmtDate(s: string) {
  try {
    return new Date(s).toLocaleString("en-PK", {
      weekday: "short",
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

export default function StaffHistoryReceiptPage() {
  const params = useParams();
  const router = useRouter();
  const id = typeof params?.id === "string" ? params.id : "";
  const [data, setData] = useState<Receipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const me = await fetch("/api/auth/me", { credentials: "include", cache: "no-store" });
      const meJson = me.ok ? await me.json() : null;
      const r = typeof meJson?.role === "string" ? meJson.role : null;
      if (r && !isStaff(r)) {
        router.replace(`/sales/${id}`);
        return;
      }

      const res = await fetch(`/api/sales/history/${id}`, {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setError(typeof j.error === "string" ? j.error : "Could not load receipt");
        setData(null);
        return;
      }
      setData((await res.json()) as Receipt);
    } catch {
      setError("Network error");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="min-h-[100dvh] bg-slate-950 text-white pb-12">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-slate-950/90 backdrop-blur-xl px-4 py-4 flex items-center gap-3">
        <Link
          href="/staff/history"
          className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 border border-white/10 active:scale-95 transition"
          aria-label="Back"
        >
          <ArrowLeft className="h-6 w-6" />
        </Link>
        <h1 className="text-lg font-bold truncate">Receipt</h1>
      </header>

      <div className="px-4 pt-6 max-w-md mx-auto space-y-6">
        {error ? (
          <div className="rounded-2xl bg-rose-500/15 border border-rose-400/30 px-4 py-3 text-sm text-rose-100">
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-8 w-48 rounded-lg bg-white/10 mx-auto" />
            <div className="h-32 rounded-2xl bg-white/5" />
          </div>
        ) : data ? (
          <>
            <div className="text-center space-y-1">
              <p className="text-sm text-white/55">{fmtDate(data.date)}</p>
              <p className="text-xs text-white/40">Paid · {data.paymentMethod || "Cash"}</p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-white/45">Items</p>
              <ul className="space-y-3">
                {data.items.map((it, i) => (
                  <li key={i} className="flex justify-between gap-3 text-sm">
                    <span className="text-white/90 min-w-0">
                      {it.quantity > 1 ? `${it.quantity} × ` : ""}
                      <span className="break-words">{it.label}</span>
                    </span>
                    <span className="tabular-nums text-emerald-300 shrink-0">Rs {money(it.lineTotal)}</span>
                  </li>
                ))}
              </ul>
              <div className="border-t border-white/10 pt-3 flex justify-between items-baseline">
                <span className="text-base font-semibold text-white">Total</span>
                <span className="text-2xl font-bold text-white tabular-nums">Rs {money(data.totalAmount)}</span>
              </div>
            </div>

            <Link
              href="/staff/pos"
              className="block w-full text-center rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 py-4 text-base font-semibold text-white shadow-lg active:scale-[0.99] transition"
            >
              New sale
            </Link>
          </>
        ) : null}
      </div>
    </div>
  );
}
