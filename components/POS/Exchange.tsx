"use client";

import React from "react";

export type ExchangeData = {
  model: string;
  imei?: string;
  value: number;
};

type Props = {
  exchange: ExchangeData | null;
  onSet: (data: ExchangeData | null) => void;
  onUpdate?: (data: ExchangeData) => void;
  formatCurrency: (n: number) => string;
};

export function Exchange({ exchange, onSet, onUpdate, formatCurrency }: Props) {
  if (exchange) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-2">
        <div className="flex justify-between items-center">
          <h3 className="font-medium text-slate-700">Exchange</h3>
          <button
            type="button"
            onClick={() => onSet(null)}
            className="text-rose-600 hover:text-rose-700 text-sm"
          >
            Remove
          </button>
        </div>
        <div className="space-y-2">
          <div>
            <label className="block text-xs text-slate-600 mb-0.5">Old Phone Model</label>
            <input
              type="text"
              value={exchange.model}
              onChange={(e) => onUpdate?.({ ...exchange, model: e.target.value })}
              placeholder="Model name"
              className="w-full px-2 py-1 text-sm rounded border border-slate-200"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-600 mb-0.5">Old IMEI</label>
            <input
              type="text"
              value={exchange.imei ?? ""}
              onChange={(e) => onUpdate?.({ ...exchange, imei: e.target.value })}
              placeholder="IMEI (optional)"
              className="w-full px-2 py-1 text-sm rounded border border-slate-200 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-600 mb-0.5">Exchange Value</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={exchange.value || ""}
              onChange={(e) =>
                onUpdate?.({ ...exchange, value: parseFloat(e.target.value) || 0 })
              }
              className="w-full px-2 py-1 text-sm rounded border border-slate-200"
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 shadow-sm">
      <h3 className="font-medium text-slate-700 mb-2">Exchange</h3>
      <button
        type="button"
        onClick={() => onSet({ model: "", imei: "", value: 0 })}
        className="w-full px-3 py-2 text-sm rounded-lg border border-dashed border-slate-300 text-slate-600 hover:bg-white hover:border-slate-400"
      >
        + Add Exchange
      </button>
    </div>
  );
}
