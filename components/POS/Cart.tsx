"use client";

import React from "react";

export type CartItem = {
  id: string;
  productId?: number;
  model: string;
  imei?: string | null;
  price: number;
  cost: number;
  profit: number;
  variantId?: number;
  inventoryId?: number | null;
  /** Accessory: no IMEI, uses accessoryProductId + quantity */
  isAccessory?: boolean;
  accessoryProductId?: number;
  quantity?: number;
  /** Bundle: multiple accessories at bundle price */
  isBundle?: boolean;
  bundleId?: number;
  bundleItems?: { accessoryProductId: number; quantity: number }[];
  /** Brand name for model-based accessory suggestions */
  brand?: string;
};

type Props = {
  items: CartItem[];
  onRemove: (id: string) => void;
  onUpdatePrice?: (id: string, price: number) => void;
  formatCurrency: (n: number) => string;
};

export function Cart({ items, onRemove, onUpdatePrice, formatCurrency }: Props) {
  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
        Cart is empty. Scan IMEI or add product.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
        <h3 className="font-medium text-slate-700">Cart</h3>
      </div>
      <div className="overflow-x-auto max-h-[320px] overflow-y-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-white">
            <tr className="border-b border-slate-200">
              <th className="text-left px-4 py-2 font-medium text-slate-600">Product</th>
              <th className="text-left px-4 py-2 font-medium text-slate-600">IMEI / Qty</th>
              <th className="text-right px-4 py-2 font-medium text-slate-600">Price</th>
              <th className="text-right px-4 py-2 font-medium text-slate-600">Cost</th>
              <th className="text-right px-4 py-2 font-medium text-slate-600">Profit</th>
              <th className="w-16" />
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-2">
                  <span className="font-medium text-slate-800">
                    {item.model}
                    {item.isBundle && (
                      <span className="text-violet-600 text-xs ml-1">(Bundle)</span>
                    )}
                    {item.isAccessory && !item.isBundle && item.quantity && item.quantity > 1 && (
                      <span className="text-slate-500 font-normal"> × {item.quantity}</span>
                    )}
                  </span>
                </td>
                <td className="px-4 py-2 font-mono text-slate-600">
                  {item.isBundle ? "× 1" : item.isAccessory ? "× " + (item.quantity ?? 1) : (item.imei ?? "—")}
                </td>
                <td className="px-4 py-2 text-right">
                  {onUpdatePrice && !item.isAccessory && !item.isBundle ? (
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={item.price}
                      onChange={(e) =>
                        onUpdatePrice(item.id, parseFloat(e.target.value) || 0)
                      }
                      className="w-20 px-2 py-1 text-right text-sm border border-slate-200 rounded"
                    />
                  ) : (
                    formatCurrency(item.price)
                  )}
                </td>
                <td className="px-4 py-2 text-right text-slate-600">
                  {formatCurrency(item.cost)}
                </td>
                <td className="px-4 py-2 text-right">
                  <span
                    className={
                      item.profit >= 0 ? "text-emerald-600" : "text-rose-600"
                    }
                  >
                    {formatCurrency(item.profit)}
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
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
