"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Wallet } from "lucide-react";

type ExpenseRow = {
  id: number;
  date: string;
  amount: number;
  description: string;
  category?: string | null;
};

export default function StaffExpensesPage() {
  const [rows, setRows] = useState<ExpenseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch("/api/expenses", { credentials: "include", cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(typeof j.error === "string" ? j.error : "Could not load expenses");
        setRows([]);
        return;
      }
      setRows(Array.isArray(j) ? j : []);
    } catch {
      setError("Network error");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="min-h-[100dvh] bg-slate-950 text-white pb-[calc(6rem+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-10 border-b border-white/10 bg-slate-950/90 backdrop-blur-xl px-4 py-3 flex items-center gap-3">
        <Link
          href="/staff/dashboard"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 border border-white/10"
          aria-label="Back"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex items-center gap-2 min-w-0">
          <Wallet className="h-5 w-5 text-emerald-300 shrink-0" aria-hidden />
          <h1 className="font-semibold text-lg truncate">Expenses</h1>
        </div>
      </header>

      <div className="px-4 pt-4 space-y-3 max-w-lg mx-auto">
        <p className="text-sm text-white/55">
          Recent shop expenses. To add new entries, use the full ERP or ask your manager.
        </p>
        {error ? (
          <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-100">
            {error}
          </div>
        ) : null}
        {loading ? (
          <div className="space-y-2 animate-pulse">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-14 rounded-xl bg-white/5" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="text-center text-sm text-white/40 py-10">No expenses loaded.</p>
        ) : (
          <ul className="space-y-2">
            {rows.slice(0, 40).map((e) => (
              <li
                key={e.id}
                className="rounded-xl border border-white/10 bg-white/[0.06] px-3 py-3 flex justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{e.description}</p>
                  <p className="text-[11px] text-white/45 mt-0.5">
                    {new Date(e.date).toLocaleDateString()}
                    {e.category ? ` · ${e.category}` : ""}
                  </p>
                </div>
                <p className="text-sm font-semibold tabular-nums text-emerald-200 shrink-0">
                  {Number(e.amount).toLocaleString("en-PK", { maximumFractionDigits: 0 })}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
