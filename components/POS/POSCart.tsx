"use client";

import React from "react";

export type CartItem = {
  id: string;
  type: "mobile" | "accessory";
  name: string;
  imei?: string | null;
  salePrice: number;
  costPrice?: number;
  quantity?: number;
  variantId?: number;
  inventoryId?: number | null;
};

type Props = {
  items: CartItem[];
  onRemove: (id: string) => void;
  onUpdatePrice?: (id: string, price: number) => void;
  formatCurrency: (n: number) => string;
};

export function POSCart({ items, onRemove, onUpdatePrice, formatCurrency }: Props) {
  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
        Cart is empty. Scan IMEI or add accessory.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
        <h3 className="font-medium text-slate-700">Product Table</h3>
      </div>
      <div className="overflow-x-auto max-h-[280px] overflow-y-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-white">
            <tr className="border-b border-slate-200">
              <th className="text-left px-4 py-2 font-medium text-slate-600">Product</th>
              <th className="text-left px-4 py-2 font-medium text-slate-600">IMEI</th>
              <th className="text-right px-4 py-2 font-medium text-slate-600">Price</th>
              <th className="text-right px-4 py-2 font-medium text-slate-600">Profit</th>
              <th className="w-12" />
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const qty = item.quantity ?? 1;
              const total = item.salePrice * qty;
              const cost = (item.costPrice ?? 0) * qty;
              const profit = total - cost;
              return (
                <tr key={item.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-2">
                    <span className="font-medium text-slate-800">{item.name}</span>
                    {qty > 1 && (
                      <span className="ml-2 text-slate-500 text-xs">×{qty}</span>
                    )}
                  </td>
                  <td className="px-4 py-2 font-mono text-slate-600">
                    {item.imei ?? "—"}
                  </td>
                  <td className="px-4 py-2 text-right">
                    {onUpdatePrice ? (
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={item.salePrice}
                        onChange={(e) =>
                          onUpdatePrice(item.id, parseFloat(e.target.value) || 0)
                        }
                        className="w-20 px-2 py-1 text-right text-sm border border-slate-200 rounded"
                      />
                    ) : (
                      formatCurrency(total)
                    )}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <span
                      className={
                        profit >= 0 ? "text-emerald-600" : "text-rose-600"
                      }
                    >
                      {formatCurrency(profit)}
                    </span>
                  </td>
                  <td className="px-4 py-2">
                    <button
                      type="button"
                      onClick={() => onRemove(item.id)}
                      className="text-rose-600 hover:text-rose-700 text-sm"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
