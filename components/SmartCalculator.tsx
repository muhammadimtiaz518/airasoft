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

function formatNum(n: number): string {
  return Number.isFinite(n) ? n.toLocaleString("en", { maximumFractionDigits: 2 }) : "—";
}

export default function SmartCalculator() {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"basic" | "profit" | "discount" | "exchange" | "emi">("basic");

  const [value, setValue] = useState("");
  const [cost, setCost] = useState("");
  const [sale, setSale] = useState("");
  const [discount, setDiscount] = useState("");
  const [exchange, setExchange] = useState("");
  const [months, setMonths] = useState("");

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

  function basicCalc() {
    setValue(safeEval(value));
  }

  const costNum = parseFloat(cost) || 0;
  const saleNum = parseFloat(sale) || 0;
  const discountNum = parseFloat(discount) || 0;
  const exchangeNum = parseFloat(exchange) || 0;
  const monthsNum = parseFloat(months) || 0;

  const profit = costNum && saleNum ? saleNum - costNum : null;
  const discountPrice = saleNum && discountNum >= 0 ? saleNum - (saleNum * discountNum) / 100 : null;
  const exchangeFinal = saleNum && exchangeNum >= 0 ? saleNum - exchangeNum : null;
  const emi = saleNum && monthsNum > 0 ? saleNum / monthsNum : null;

  const inputClass =
    "w-full px-3 py-2.5 text-sm rounded-lg border border-slate-200 mb-2 focus:outline-none focus:ring-2 focus:ring-slate-300";
  const btnClass = "w-full py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="fixed bottom-5 right-5 w-12 h-12 rounded-full bg-slate-900 text-white flex items-center justify-center text-xl shadow-lg hover:bg-slate-800 transition-colors z-[9999]"
        title="Smart Calculator (Ctrl+M)"
      >
        🧮
      </button>

      {open && (
        <div className="fixed bottom-20 right-5 bg-white p-5 rounded-xl shadow-xl border border-slate-200 w-[300px] z-[9999]">
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as typeof mode)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 mb-4 focus:outline-none focus:ring-2 focus:ring-slate-300"
          >
            <option value="basic">Calculator</option>
            <option value="profit">Profit</option>
            <option value="discount">Discount</option>
            <option value="exchange">Exchange</option>
            <option value="emi">EMI</option>
          </select>

          {mode === "basic" && (
            <>
              <input
                value={value}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && basicCalc()}
                placeholder="Enter math (e.g. 100 * 1.15)"
                className={inputClass}
              />
              <button type="button" onClick={basicCalc} className={btnClass}>
                Calculate
              </button>
            </>
          )}

          {mode === "profit" && (
            <>
              <input
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="Cost Price"
                type="number"
                className={inputClass}
              />
              <input
                value={sale}
                onChange={(e) => setSale(e.target.value)}
                placeholder="Sale Price"
                type="number"
                className={inputClass}
              />
              <div className="mt-2 px-2 py-2 rounded-lg bg-emerald-50 text-emerald-800 text-sm font-medium">
                Profit: {formatNum(profit ?? 0)}
              </div>
            </>
          )}

          {mode === "discount" && (
            <>
              <input
                value={sale}
                onChange={(e) => setSale(e.target.value)}
                placeholder="Sale Price"
                type="number"
                className={inputClass}
              />
              <input
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                placeholder="Discount %"
                type="number"
                className={inputClass}
              />
              <div className="mt-2 px-2 py-2 rounded-lg bg-slate-50 text-slate-800 text-sm font-medium">
                Final Price: {formatNum(discountPrice ?? 0)}
              </div>
            </>
          )}

          {mode === "exchange" && (
            <>
              <input
                value={sale}
                onChange={(e) => setSale(e.target.value)}
                placeholder="New Phone Price"
                type="number"
                className={inputClass}
              />
              <input
                value={exchange}
                onChange={(e) => setExchange(e.target.value)}
                placeholder="Old Phone Value"
                type="number"
                className={inputClass}
              />
              <div className="mt-2 px-2 py-2 rounded-lg bg-blue-50 text-blue-800 text-sm font-medium">
                Customer Pays: {formatNum(exchangeFinal ?? 0)}
              </div>
            </>
          )}

          {mode === "emi" && (
            <>
              <input
                value={sale}
                onChange={(e) => setSale(e.target.value)}
                placeholder="Phone Price"
                type="number"
                className={inputClass}
              />
              <input
                value={months}
                onChange={(e) => setMonths(e.target.value)}
                placeholder="Months"
                type="number"
                className={inputClass}
              />
              <div className="mt-2 px-2 py-2 rounded-lg bg-violet-50 text-violet-800 text-sm font-medium">
                Monthly EMI: {formatNum(emi ?? 0)}
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
