"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Barcode, Plus, PlusCircle, ShoppingBag, X } from "lucide-react";

type Props = {
  posAllowed: boolean;
};

/**
 * Expandable FAB for staff mobile dashboard — quick POS actions.
 */
export function StaffMobileFab({ posAllowed }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  if (!posAllowed) return null;

  return (
    <div className="fixed right-4 z-[58] flex flex-col items-end gap-3" style={{ bottom: "calc(1.25rem + env(safe-area-inset-bottom, 0px))" }}>
      {open ? (
        <div className="flex flex-col items-end gap-2 opacity-100 transition-opacity duration-200">
          <Link
            href="/staff/pos"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 rounded-2xl border border-white/20 bg-slate-900/92 px-4 py-3 text-sm font-semibold text-white shadow-xl backdrop-blur-xl"
          >
            <ShoppingBag className="h-5 w-5 text-emerald-300" />
            Quick sale
          </Link>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              router.push("/staff/pos?fab=scan");
            }}
            className="flex items-center gap-3 rounded-2xl border border-white/20 bg-slate-900/92 px-4 py-3 text-sm font-semibold text-white shadow-xl backdrop-blur-xl"
          >
            <Barcode className="h-5 w-5 text-cyan-300" />
            Scan item
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              router.push("/staff/pos?fab=manual");
            }}
            className="flex items-center gap-3 rounded-2xl border border-white/20 bg-slate-900/92 px-4 py-3 text-sm font-semibold text-white shadow-xl backdrop-blur-xl"
          >
            <PlusCircle className="h-5 w-5 text-violet-300" />
            Add entry
          </button>
        </div>
      ) : null}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={open ? "Close quick actions" : "Open quick actions"}
        className="flex h-14 w-14 items-center justify-center rounded-full text-white ring-2 ring-white/25 transition-transform active:scale-95"
        style={{
          background: `linear-gradient(145deg, var(--staff-brand, #10b981), var(--staff-brand-soft, #2dd4bf), #2563eb)`,
          boxShadow: `0 8px 32px -4px color-mix(in srgb, var(--staff-brand, #10b981) 55%, transparent)`,
        }}
      >
        {open ? <X className="h-7 w-7" strokeWidth={2.2} /> : <Plus className="h-7 w-7" strokeWidth={2.5} />}
      </button>
    </div>
  );
}
