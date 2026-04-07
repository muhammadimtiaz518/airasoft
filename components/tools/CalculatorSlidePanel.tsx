"use client";

import React, { useEffect } from "react";
import { CalculatorPanel } from "./CalculatorPanel";

type Props = {
  open: boolean;
  onClose: () => void;
};

export function CalculatorSlidePanel({ open, onClose }: Props) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);

  return (
    <div
      className={`fixed inset-0 z-[9997] transition-opacity duration-100 ease-out ${
        open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
      }`}
      style={{ visibility: open ? "visible" : "hidden" }}
      aria-hidden={!open}
    >
      <div
        className="absolute inset-0 bg-black/25"
        onClick={open ? onClose : undefined}
        aria-hidden
      />
      <div
        className="fixed right-0 top-0 bottom-0 z-[9998] w-full max-w-[400px] bg-white border-l border-slate-200 shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
        style={{ animation: open ? "slideInRight 0.25s ease-out" : undefined }}
      >
        {/* Header - same as KhataBook */}
        <div className="flex items-center justify-between shrink-0 px-4 py-3 border-b border-slate-200 bg-slate-50">
          <h2 className="text-base font-semibold text-slate-900">Calculator</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-200 hover:text-slate-800 transition-colors"
            aria-label="Close"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* POS-style calculator */}
        <div className="flex-1 min-h-0 overflow-auto p-4 flex items-center justify-center">
          <CalculatorPanel onClose={onClose} keyboardEnabled={open} />
        </div>
      </div>
      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes slideInRight {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
      `}} />
    </div>
  );
}
