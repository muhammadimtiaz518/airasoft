"use client";

import React from "react";

export type ExchangeData = {
  model: string;
  imei?: string;
  condition: string;
  value: number;
};

type Props = {
  exchange: ExchangeData | null;
  onSet: (data: ExchangeData | null) => void;
  formatCurrency: (n: number) => string;
};

export function POSExchange({ exchange, onSet, formatCurrency }: Props) {
  if (exchange) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-2">
          <div className="flex justify-between items-center">
            <span className="text-xs font-medium text-slate-600">Exchange Device</span>
            <button
              type="button"
              onClick={() => onSet(null)}
              className="text-rose-600 hover:text-rose-700 text-sm"
            >
              Remove
            </button>
          </div>
          <p className="text-sm text-slate-800">
            {exchange.model} — {exchange.condition}
          </p>
          <p className="text-sm font-medium text-slate-900">
            Value: {formatCurrency(exchange.value)}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 shadow-sm">
      <label className="block text-xs font-medium text-slate-600 mb-2">
        Exchange Device
      </label>
      <button
        type="button"
        onClick={() =>
          onSet({
            model: "",
            condition: "Good",
            value: 0,
          })
        }
        className="w-full px-3 py-2 text-sm rounded-lg border border-dashed border-slate-300 text-slate-600 hover:bg-white hover:border-slate-400"
      >
        + Add Exchange
      </button>
    </div>
  );
}
