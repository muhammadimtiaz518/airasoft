"use client";

import React, { useState, useEffect } from "react";
import { KhataPopup } from "./KhataPopup";

/** Khata/ledger icon */
function KhataIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
      />
    </svg>
  );
}

export function KhataButton() {
  const [open, setOpen] = useState(false);
  const [canAccess, setCanAccess] = useState(false);

  useEffect(() => {
    fetch("/api/khata/me", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : { canAccess: false }))
      .then((d) => setCanAccess(!!d?.canAccess))
      .catch(() => setCanAccess(false));
  }, []);

  if (!canAccess) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-24 right-6 w-14 h-14 rounded-full bg-amber-600 text-white flex items-center justify-center shadow-lg hover:bg-amber-500 active:scale-95 transition-all z-[9996]"
        title="Personal Khata"
        aria-label="Open khata"
      >
        <KhataIcon className="w-7 h-7" />
      </button>
      {open && <KhataPopup onClose={() => setOpen(false)} />}
    </>
  );
}
