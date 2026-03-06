"use client";

import { useState, useEffect } from "react";

function safeEval(expr: string): string {
  const sanitized = expr.replace(/[^\d+\-*/().%\s]/g, "");
  if (!sanitized.trim()) return "";
  try {
    const result = Function(`"use strict"; return (${sanitized})`)();
    return String(Number.isFinite(result) ? result : result);
  } catch {
    return "Error";
  }
}

export default function GlobalCalculator() {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");

  useEffect(() => {
    const keyHandler = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === "m") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", keyHandler);
    return () => window.removeEventListener("keydown", keyHandler);
  }, []);

  function calculate() {
    setValue(safeEval(value));
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="fixed bottom-5 right-5 w-12 h-12 rounded-full bg-slate-900 text-white flex items-center justify-center text-xl shadow-lg hover:bg-slate-800 transition-colors z-[9999]"
        title="Calculator (Ctrl+M)"
      >
        🧮
      </button>

      {open && (
        <div
          className="fixed bottom-20 right-5 bg-white p-5 rounded-xl shadow-xl border border-slate-200 w-[260px] z-[9999]"
          style={{ boxShadow: "0 10px 25px rgba(0,0,0,0.15)" }}
        >
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && calculate()}
            placeholder="Enter calculation (e.g. 100 * 1.15)"
            className="w-full px-3 py-2.5 text-sm rounded-lg border border-slate-200 mb-3 focus:outline-none focus:ring-2 focus:ring-slate-300"
          />
          <button
            type="button"
            onClick={calculate}
            className="w-full py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800"
          >
            Calculate
          </button>
        </div>
      )}
    </>
  );
}
