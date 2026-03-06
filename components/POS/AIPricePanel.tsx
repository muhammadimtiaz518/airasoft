"use client";

import React, { useEffect, useState } from "react";

type PendingItem = {
  model: string;
  imei: string | null;
  variantId: number;
  inventoryId: number;
  cost: number;
  defaultPrice: number;
};

type AISuggestion = {
  model: string;
  purchasePrice: number;
  suggestedPrice: number;
  expectedProfit: number;
};

type Props = {
  pending: PendingItem | null;
  onAccept: (price: number) => void;
  onCancel: () => void;
  formatCurrency: (n: number) => string;
};

export function AIPricePanel({
  pending,
  onAccept,
  onCancel,
  formatCurrency,
}: Props) {
  const [suggestion, setSuggestion] = useState<AISuggestion | null>(null);
  const [loading, setLoading] = useState(false);
  const [editPrice, setEditPrice] = useState<string>("");

  useEffect(() => {
    if (!pending) {
      setSuggestion(null);
      setEditPrice("");
      return;
    }
    setEditPrice("");
    setLoading(true);
    fetch(
      `/api/ai/price-suggestion?variantId=${pending.variantId}&inventoryId=${pending.inventoryId}`,
      { credentials: "include" }
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.suggestedPrice != null) {
          setSuggestion({
            model: d.model ?? pending.model,
            purchasePrice: d.purchasePrice ?? pending.cost,
            suggestedPrice: d.suggestedPrice,
            expectedProfit: d.expectedProfit ?? d.suggestedPrice - d.purchasePrice,
          });
          setEditPrice(String(d.suggestedPrice));
        } else {
          setSuggestion({
            model: pending.model,
            purchasePrice: pending.cost,
            suggestedPrice: pending.defaultPrice,
            expectedProfit: pending.defaultPrice - pending.cost,
          });
          setEditPrice(String(pending.defaultPrice));
        }
      })
      .catch(() => {
        setSuggestion({
          model: pending.model,
          purchasePrice: pending.cost,
          suggestedPrice: pending.defaultPrice,
          expectedProfit: pending.defaultPrice - pending.cost,
        });
        setEditPrice(String(pending.defaultPrice));
      })
      .finally(() => setLoading(false));
  }, [pending]);

  if (!pending) return null;

  const suggestedPrice = suggestion?.suggestedPrice ?? pending.defaultPrice;
  const priceToUse = parseFloat(editPrice) || suggestedPrice;
  const profitToUse = priceToUse - pending.cost;

  return (
    <div className="rounded-xl border-2 border-violet-200 bg-violet-50/80 p-4 shadow-sm">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-violet-600">
          <svg
            className="w-5 h-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
            />
          </svg>
        </span>
        <h3 className="font-semibold text-slate-800">AI Suggested Price</h3>
      </div>

      {loading ? (
        <div className="py-4 text-slate-500 text-sm">Loading AI suggestion…</div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div>
              <span className="text-slate-500">Model:</span>
              <p className="font-medium text-slate-800 truncate">{suggestion?.model ?? pending.model}</p>
            </div>
            <div>
              <span className="text-slate-500">Purchase:</span>
              <p className="font-medium text-slate-800">{formatCurrency(pending.cost)}</p>
            </div>
            <div>
              <span className="text-slate-500">AI Price:</span>
              <p className="font-bold text-violet-700">{formatCurrency(suggestedPrice)}</p>
            </div>
            <div>
              <span className="text-slate-500">Expected Profit:</span>
              <p className="font-bold text-emerald-600">{formatCurrency(profitToUse)}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm text-slate-600">Price:</label>
            <input
              type="number"
              step="1"
              min="0"
              value={editPrice}
              onChange={(e) => setEditPrice(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg border border-slate-200 text-slate-800"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onAccept(priceToUse)}
              className="flex-1 py-2 rounded-lg bg-violet-600 text-white font-medium hover:bg-violet-700"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
