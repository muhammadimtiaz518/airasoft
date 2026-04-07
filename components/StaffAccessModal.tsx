"use client";

import React, { memo } from "react";
import { LanStaffAccessContent } from "./LanStaffAccessPanel";

/** Always mounted: visibility toggled with CSS so open is instant (data from global cache). */
export const StaffAccessModal = memo(function StaffAccessModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 transition-opacity duration-100 ease-out ${
        open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
      }`}
      style={{ visibility: open ? "visible" : "hidden" }}
      aria-hidden={!open}
    >
      <div
        className="absolute inset-0 bg-black/40"
        onClick={open ? onClose : undefined}
        aria-hidden
      />
      <div
        className="relative w-full max-w-2xl max-h-[min(92dvh,920px)] overflow-hidden flex flex-col rounded-xl bg-white shadow-xl mx-auto"
        role="dialog"
        aria-modal={open}
        aria-labelledby="staff-access-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <h2 id="staff-access-modal-title" className="text-lg font-semibold text-slate-900">
            Staff Access (Same WiFi)
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 border border-slate-200"
          >
            Close
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 min-h-0">
          <LanStaffAccessContent />
        </div>
      </div>
    </div>
  );
});
