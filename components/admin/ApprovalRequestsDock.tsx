"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronDown, ChevronUp, ShieldAlert } from "lucide-react";
import { isOwnerOrManager } from "@/lib/staff-permissions";
import { ADMIN_SHOP_REALTIME_EVENT } from "@/lib/staff-shop-realtime";

type Row = {
  id: number;
  staffId: number;
  staffName: string;
  type: string;
  value: number;
  status: string;
  meta: unknown;
  createdAt: string;
};

function money(n: number) {
  return (Number.isFinite(n) ? n : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

export function ApprovalRequestsDock({ userRole }: { userRole: string | null }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [acting, setActing] = useState<number | null>(null);

  const allowed = userRole != null && isOwnerOrManager(userRole);

  const load = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    try {
      const r = await fetch("/api/approval/requests?status=PENDING", { credentials: "include" });
      if (!r.ok) return;
      const data = (await r.json()) as Row[];
      setRows(Array.isArray(data) ? data : []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [allowed]);

  useEffect(() => {
    if (!allowed) return;
    void load();
  }, [allowed, load]);

  useEffect(() => {
    if (!allowed) return;
    const h = (e: Event) => {
      const d = (e as CustomEvent<{ type?: string }>).detail;
      if (d && typeof d === "object" && d.type === "APPROVAL") void load();
    };
    window.addEventListener(ADMIN_SHOP_REALTIME_EVENT, h as EventListener);
    return () => window.removeEventListener(ADMIN_SHOP_REALTIME_EVENT, h as EventListener);
  }, [allowed, load]);

  const act = async (id: number, status: "APPROVED" | "REJECTED") => {
    setActing(id);
    try {
      const r = await fetch(`/api/approval/requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status }),
      });
      if (r.ok) void load();
    } finally {
      setActing(null);
    }
  };

  if (!allowed) return null;

  const pending = rows.length;

  return (
    <div className="fixed bottom-4 right-4 z-[85] flex max-w-[min(100vw-2rem,22rem)] flex-col items-end gap-2">
      {open ? (
        <div className="w-full rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3 py-2">
            <span className="text-sm font-semibold text-slate-800">Pending approvals</span>
            <button
              type="button"
              className="rounded-lg p-1 text-slate-500 hover:bg-slate-200"
              onClick={() => setOpen(false)}
              aria-label="Collapse"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>
          <div className="max-h-72 overflow-y-auto">
            {loading ? (
              <p className="p-3 text-sm text-slate-500">Loading…</p>
            ) : pending === 0 ? (
              <p className="p-3 text-sm text-slate-500">No pending requests.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <li key={row.id} className="p-3 text-sm">
                    <p className="font-medium text-slate-900">
                      {row.staffName}{" "}
                      <span className="font-normal text-slate-500">
                        · {row.type === "DISCOUNT" ? "discount" : "price edit"}
                      </span>
                    </p>
                    <p className="mt-0.5 text-slate-700">
                      {row.type === "DISCOUNT" ? (
                        <>Wants discount of {money(row.value)}</>
                      ) : (
                        <>Proposed sale total {money(row.value)}</>
                      )}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        disabled={acting === row.id}
                        className="flex-1 rounded-lg bg-emerald-600 px-2 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                        onClick={() => void act(row.id, "APPROVED")}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={acting === row.id}
                        className="flex-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1.5 text-xs font-semibold text-rose-800 disabled:opacity-50"
                        onClick={() => void act(row.id, "REJECTED")}
                      >
                        Reject
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) void load();
        }}
        className="flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-950 shadow-lg hover:bg-amber-100"
      >
        <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden />
        <span>Approvals</span>
        {pending > 0 ? (
          <span className="rounded-full bg-amber-600 px-2 py-0.5 text-xs text-white">{pending}</span>
        ) : null}
        {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>
    </div>
  );
}
