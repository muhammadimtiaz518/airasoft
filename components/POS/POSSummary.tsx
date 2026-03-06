"use client";

import React, { useMemo } from "react";

type CartItem = {
  salePrice: number;
  costPrice?: number;
  quantity?: number;
};

type Props = {
  items: CartItem[];
  exchangeValue?: number;
  paidAmount: number;
  onPaidChange: (v: number) => void;
  onComplete: () => void;
  formatCurrency: (n: number) => string;
  completing?: boolean;
};

export function POSSummary({
  items,
  exchangeValue = 0,
  paidAmount,
  onPaidChange,
  onComplete,
  formatCurrency,
  completing = false,
}: Props) {
  const { total, cost, profit } = useMemo(() => {
    let t = 0;
    let c = 0;
    for (const item of items) {
      const qty = item.quantity ?? 1;
      t += item.salePrice * qty;
      c += (item.costPrice ?? 0) * qty;
    }
    return {
      total: t,
      cost: c,
      profit: t - c,
    };
  }, [items]);

  const afterExchange = total - exchangeValue;
  const due = Math.max(0, afterExchange - paidAmount);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
      <h3 className="font-medium text-slate-700">Total / Profit / Final</h3>
      <div className="space-y-1 text-sm">
        <div className="flex justify-between">
          <span className="text-slate-600">Subtotal</span>
          <span className="font-medium">{formatCurrency(total)}</span>
        </div>
        {exchangeValue > 0 && (
          <div className="flex justify-between text-emerald-600">
            <span>Exchange (-)</span>
            <span>-{formatCurrency(exchangeValue)}</span>
          </div>
        )}
        <div className="flex justify-between pt-2 border-t border-slate-200">
          <span className="text-slate-600">Total</span>
          <span className="font-bold text-slate-900">
            {formatCurrency(afterExchange)}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-600">Profit</span>
          <span
            className={
              profit >= 0 ? "text-emerald-600 font-medium" : "text-rose-600"
            }
          >
            {formatCurrency(profit)}
          </span>
        </div>
      </div>
      <div>
        <label className="block text-xs font-medium text-slate-600 mb-1">
          Paid Amount
        </label>
        <input
          type="number"
          step="0.01"
          min="0"
          value={paidAmount || ""}
          onChange={(e) => onPaidChange(parseFloat(e.target.value) || 0)}
          className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
        />
      </div>
      <div className="flex justify-between items-center pt-2 border-t border-slate-200">
        <span className="text-slate-600">Due</span>
        <span className="font-semibold text-amber-700">{formatCurrency(due)}</span>
      </div>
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
