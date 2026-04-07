"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bell } from "lucide-react";

type Row = {
  id: number;
  type: string;
  title: string;
  message: string;
  read: boolean;
  link: string | null;
  createdAt: string;
};

export default function StaffNotificationsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/staff/notifications", { credentials: "include" });
      const data = r.ok ? await r.json() : [];
      setRows(Array.isArray(data) ? data : []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const markRead = async (id: number) => {
    try {
      await fetch(`/api/staff/notifications?id=${id}`, {
        method: "PATCH",
        credentials: "include",
      });
      setRows((prev) => prev.map((x) => (x.id === id ? { ...x, read: true } : x)));
    } catch {
      // no-op
    }
  };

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
          <Bell className="h-5 w-5 text-violet-300 shrink-0" />
          <h1 className="text-lg font-semibold truncate">Alerts</h1>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 py-4 space-y-3 pb-24">
        {loading ? (
          <p className="text-sm text-white/50 text-center py-12">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-white/50 text-center py-12">No notifications yet.</p>
        ) : (
          rows.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl border px-4 py-3 ${
                n.read
                  ? "border-white/10 bg-white/[0.04]"
                  : "border-cyan-400/30 bg-cyan-500/[0.08]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-white/40">
                    {n.type.replace(/_/g, " ")}
                  </p>
                  <p className="text-sm font-semibold text-white mt-0.5">{n.title}</p>
                  <p className="text-xs text-white/65 mt-1 whitespace-pre-wrap">{n.message}</p>
                  <p className="text-[10px] text-white/35 mt-2">
                    {new Date(n.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {n.link ? (
                  <Link
                    href={n.link}
                    onClick={() => void markRead(n.id)}
                    className="rounded-xl bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                  >
                    Open
                  </Link>
                ) : null}
                {!n.read ? (
                  <button
                    type="button"
                    onClick={() => void markRead(n.id)}
                    className="rounded-xl border border-white/20 px-3 py-2 text-xs font-medium text-white"
                  >
                    Mark read
                  </button>
                ) : null}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
