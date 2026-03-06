"use client";

import React, { useState } from "react";
import { CalculatorPopup } from "./CalculatorPopup";
import { KhataPopup } from "./KhataPopup";

const btnClass =
  "w-14 h-14 rounded-full bg-slate-900 text-white flex items-center justify-center shadow-lg hover:bg-slate-800 active:scale-95 transition-all";

/** Calculator icon (Heroicons style) */
function CalculatorIcon({ className }: { className?: string }) {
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
        d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"
      />
    </svg>
  );
}

/** Ledger/book icon */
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
        d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
      />
    </svg>
  );
}

export function FloatingTools() {
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const [khataOpen, setKhataOpen] = useState(false);

  return (
    <>
      <div
        className="fixed flex flex-col gap-3 z-[9997]"
        style={{ bottom: 20, right: 20 }}
      >
        <button
          type="button"
          onClick={() => setCalculatorOpen(true)}
          className={btnClass}
          title="Calculator"
          aria-label="Open calculator"
        >
          <CalculatorIcon className="w-7 h-7" />
        </button>
        <button
          type="button"
          onClick={() => setKhataOpen(true)}
          className={btnClass}
          title="Digital Khata Pro"
          aria-label="Open khata"
        >
          <KhataIcon className="w-7 h-7" />
        </button>
      </div>
      {calculatorOpen && <CalculatorPopup onClose={() => setCalculatorOpen(false)} />}
      {khataOpen && <KhataPopup onClose={() => setKhataOpen(false)} />}
    </>
  );
}
