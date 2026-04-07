"use client";

import React, { useMemo } from "react";

type CartItem = {
  price: number;
  cost: number;
  profit: number;
};

type Props = {
  items: CartItem[];
  discount: number;
  onDiscountChange: (v: number) => void;
  exchangeValue: number;
  paymentMethod: string;
  onPaymentMethodChange: (v: string) => void;
  onComplete: () => void;
  formatCurrency: (n: number) => string;
  completing?: boolean;
  printAfterCheckout?: boolean;
  onPrintAfterCheckoutChange?: (v: boolean) => void;
  luckyDrawContribution?: number;
};

export function Summary({
  items,
  discount,
  onDiscountChange,
  exchangeValue,
  paymentMethod,
  onPaymentMethodChange,
  onComplete,
  formatCurrency,
  completing = false,
  printAfterCheckout = false,
  onPrintAfterCheckoutChange,
  luckyDrawContribution = 0,
}: Props) {
  const { subtotal, profit, final } = useMemo(() => {
    const t = items.reduce((s, i) => s + i.price, 0) + luckyDrawContribution;
    const p = items.reduce((s, i) => s + i.profit, 0);
    const f = Math.max(0, t - discount - exchangeValue);
    return { subtotal: t, profit: p, final: f };
  }, [items, discount, exchangeValue, luckyDrawContribution]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
      <h3 className="font-medium text-slate-700">Payment Panel</h3>
      <div className="space-y-1 text-sm">
        <div className="flex justify-between">
          <span className="text-slate-600">Subtotal</span>
          <span className="font-medium">{formatCurrency(subtotal)}</span>
        </div>
        {luckyDrawContribution > 0 && (
          <div className="flex justify-between text-amber-600">
            <span>Lucky Draw Contribution</span>
            <span>+{formatCurrency(luckyDrawContribution)}</span>
          </div>
        )}
        <div>
          <label className="block text-xs text-slate-600 mb-0.5">Discount</label>
          <input
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={discount === 0 ? "" : discount}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "") {
                onDiscountChange(0);
                return;
              }
              const n = parseFloat(v);
              if (!Number.isNaN(n)) onDiscountChange(Math.max(0, n));
            }}
            className="w-full px-2 py-1 text-sm rounded border border-slate-200 tabular-nums"
          />
        </div>
        {exchangeValue > 0 && (
          <div className="flex justify-between text-emerald-600">
            <span>Exchange Value</span>
            <span>-{formatCurrency(exchangeValue)}</span>
          </div>
        )}
        <div className="flex justify-between pt-2 border-t border-slate-200">
          <span className="text-slate-700 font-medium">Final Total</span>
          <span className="font-bold text-slate-900 text-lg">{formatCurrency(final)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-600">Profit</span>
          <span
            className={
              profit >= 0 ? "text-emerald-600 font-semibold" : "text-rose-600 font-semibold"
            }
          >
            {formatCurrency(profit)}
          </span>
        </div>
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-600 mb-2">Payment Method</label>
        <div className="flex flex-wrap gap-2">
          {["Cash", "Bank Transfer", "Credit"].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onPaymentMethodChange(m === "Bank Transfer" ? "Bank" : m)}
              className={`px-3 py-2 rounded-lg text-sm font-medium ${
                paymentMethod === (m === "Bank Transfer" ? "Bank" : m)
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>
      {onPrintAfterCheckoutChange && (
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={printAfterCheckout}
            onChange={(e) => onPrintAfterCheckoutChange?.(e.target.checked)}
            className="rounded border-slate-300"
          />
          <span className="text-sm text-slate-600">Print after checkout</span>
        </label>
      )}
      <button
        type="button"
        onClick={onComplete}
        disabled={items.length === 0 || completing}
        className="w-full py-3 rounded-lg bg-slate-900 text-white font-medium hover:bg-slate-800 disabled:opacity-50"
      >
        {completing ? "Complete…" : "Complete Sale"}
      </button>
    </div>
  );
}
