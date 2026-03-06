"use client";

import React, { useState, useCallback, useEffect } from "react";

function safeEval(expr: string): string {
  const sanitized = expr.replace(/[^\d+\-*/().\s]/g, "");
  if (!sanitized.trim()) return "";
  try {
    const result = Function(`"use strict"; return (${sanitized})`)();
    const num = Number(result);
    return Number.isFinite(num) ? String(num) : "Error";
  } catch {
    return "Error";
  }
}

type Props = {
  onClose: () => void;
};

const BTN_CLASS =
  "min-h-[52px] min-w-[52px] text-lg font-semibold rounded-xl border-2 border-slate-200 bg-white text-slate-800 hover:bg-slate-50 active:scale-95 transition-all touch-manipulation select-none";

export function CalculatorPopup({ onClose }: Props) {
  const [display, setDisplay] = useState("0");
  const [prevValue, setPrevValue] = useState<string | null>(null);
  const [operator, setOperator] = useState<string | null>(null);

  const calculate = useCallback(() => {
    if (operator && prevValue != null) {
      const expr = `${prevValue} ${operator} ${display}`;
      const result = safeEval(expr);
      setDisplay(result === "Error" ? "0" : result);
      setPrevValue(null);
      setOperator(null);
    }
  }, [display, operator, prevValue]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        calculate();
        return;
      }
      if (e.key >= "0" && e.key <= "9") {
        e.preventDefault();
        setDisplay((d) => (d === "0" ? e.key : d + e.key));
        return;
      }
      if (e.key === ".") {
        e.preventDefault();
        if (!display.includes(".")) setDisplay((d) => d + ".");
        return;
      }
      if (["+", "-", "*", "/"].includes(e.key)) {
        e.preventDefault();
        if (operator && prevValue != null) {
          const expr = `${prevValue} ${operator} ${display}`;
          const result = safeEval(expr);
          setPrevValue(result === "Error" ? prevValue : result);
          setDisplay(result === "Error" ? display : "0");
        } else {
          setPrevValue(display);
          setDisplay("0");
        }
        setOperator(e.key === "*" ? "*" : e.key === "/" ? "/" : e.key);
        return;
      }
      if (e.key === "Backspace") {
        e.preventDefault();
        setDisplay((d) => (d.length <= 1 ? "0" : d.slice(0, -1)));
      }
    },
    [onClose, calculate, operator, prevValue, display]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  const appendDigit = (d: string) => {
    setDisplay((prev) => (prev === "0" ? d : prev + d));
  };

  const setOp = (op: string) => {
    if (operator && prevValue != null) {
      const expr = `${prevValue} ${operator} ${display}`;
      const result = safeEval(expr);
      setPrevValue(result === "Error" ? prevValue : result);
      setDisplay(result === "Error" ? display : "0");
    } else {
      setPrevValue(display);
      setDisplay("0");
    }
    setOperator(op);
  };

  const handleClear = () => {
    setDisplay("0");
    setPrevValue(null);
    setOperator(null);
  };

  const handleBackspace = () => {
    setDisplay((d) => (d.length <= 1 ? "0" : d.slice(0, -1)));
  };

  return (
    <div className="fixed inset-0 z-[9998] flex items-end justify-end p-4 pb-24 sm:items-center sm:justify-center sm:p-6">
      <div
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
        aria-hidden
      />
      <div
        className="relative w-full max-w-sm rounded-2xl border-2 border-slate-200 bg-slate-50 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Display */}
        <div className="px-4 py-5 bg-slate-900">
          <div className="text-right text-3xl font-mono font-bold text-white truncate min-h-[44px]">
            {display}
          </div>
          {prevValue != null && operator && (
            <div className="text-right text-sm text-slate-400 mt-1 font-mono">
              {prevValue} {operator}
            </div>
          )}
        </div>

        {/* Buttons */}
        <div className="p-4 grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={handleClear}
            className={`${BTN_CLASS} col-span-2 bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100`}
          >
            AC
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            className={`${BTN_CLASS} bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100`}
          >
            C
          </button>
          <button
            type="button"
            onClick={() => setOp("/")}
            className={`${BTN_CLASS} bg-slate-200 border-slate-300 text-slate-800`}
          >
            ÷
          </button>

          {["7", "8", "9", "*"].map((k) => (
            <button
              key={k}
              type="button"
              onClick={() =>
                k === "*" ? setOp("*") : appendDigit(k)
              }
              className={BTN_CLASS}
            >
              {k === "*" ? "×" : k}
            </button>
          ))}
          {["4", "5", "6", "-"].map((k) => (
            <button
              key={k}
              type="button"
              onClick={() =>
                k === "-" ? setOp("-") : appendDigit(k)
              }
              className={BTN_CLASS}
            >
              {k}
            </button>
          ))}
          {["1", "2", "3", "+"].map((k) => (
            <button
              key={k}
              type="button"
              onClick={() =>
                k === "+" ? setOp("+") : appendDigit(k)
              }
              className={BTN_CLASS}
            >
              {k}
            </button>
          ))}
          <button
            type="button"
            onClick={() => appendDigit("0")}
            className={BTN_CLASS}
          >
            0
          </button>
          <button
            type="button"
            onClick={() => !display.includes(".") && appendDigit(".")}
            className={BTN_CLASS}
          >
            .
          </button>
          <button
            type="button"
            onClick={calculate}
            className={`${BTN_CLASS} col-span-2 bg-slate-900 text-white border-slate-900 hover:bg-slate-800`}
          >
            =
          </button>
        </div>
      </div>
    </div>
  );
}
