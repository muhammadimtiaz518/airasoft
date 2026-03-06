"use client";

import React from "react";

type AccessoryProduct = {
  id: number;
  name: string;
  salePrice: number;
  purchasePrice?: number;
  stockQuantity: number;
  categoryName?: string;
};

type Bundle = {
  id: number;
  name: string;
  bundlePrice: number;
  items: { accessoryProductId: number; quantity: number; name: string; stockQuantity: number }[];
};

type Props = {
  products: AccessoryProduct[];
  bundles: Bundle[];
  suggested: AccessoryProduct[];
  onAddAccessory: (acc: { id: number; name: string; salePrice: number; purchasePrice?: number; stockQuantity: number }) => void;
  onAddBundle: (bundle: Bundle) => void;
  formatCurrency: (n: number) => string;
};

export function AccessoriesPanel({
  products,
  bundles,
  suggested,
  onAddAccessory,
  onAddBundle,
  formatCurrency,
}: Props) {
  const accMap = new Map(products.map((p) => [p.id, p]));

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
        <h3 className="font-medium text-slate-700">Accessories</h3>
      </div>
      <div className="overflow-y-auto max-h-[400px] p-3 space-y-4">
        {suggested.length > 0 && (
          <div>
            <p className="text-xs font-medium text-amber-600 mb-2">Suggested for your cart</p>
            <div className="space-y-1.5">
              {suggested.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onAddAccessory({ ...p, purchasePrice: p.purchasePrice ?? 0 })}
                  disabled={p.stockQuantity < 1}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-left text-sm disabled:opacity-50"
                >
                  <span className="font-medium text-slate-800">{p.name}</span>
                  <span className="text-amber-700 font-medium">{formatCurrency(p.salePrice)}</span>
                  <span className="ml-2 text-emerald-600 font-medium">+</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {bundles.length > 0 && (
          <div>
            <p className="text-xs font-medium text-slate-500 mb-2">Recommended Bundle</p>
            <div className="space-y-1.5">
              {bundles.map((b) => {
                const canAdd = b.items.every((i) => {
                  const acc = accMap.get(i.accessoryProductId);
                  return acc && acc.stockQuantity >= i.quantity;
                });
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onAddBundle(b)}
                    disabled={!canAdd}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-violet-50 hover:bg-violet-100 text-left text-sm disabled:opacity-50"
                  >
                    <span className="font-medium text-slate-800">{b.name}</span>
                    <span className="text-violet-700 font-medium">{formatCurrency(b.bundlePrice)}</span>
                    <span className="ml-2 text-emerald-600 font-medium">+</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <p className="text-xs font-medium text-slate-500 mb-2">All Accessories</p>
          <div className="space-y-1.5">
            {products.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onAddAccessory({ ...p, purchasePrice: p.purchasePrice ?? 0 })}
                disabled={p.stockQuantity < 1}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 text-left text-sm disabled:opacity-50"
              >
                <span className="font-medium text-slate-800">{p.name}</span>
                <span className="text-slate-600 font-medium">{formatCurrency(p.salePrice)}</span>
                <span className="ml-2 text-emerald-600 font-medium">+</span>
              </button>
            ))}
          </div>
        </div>

        {products.length === 0 && bundles.length === 0 && (
          <p className="text-sm text-slate-500 py-4 text-center">No accessories in stock</p>
        )}
      </div>
    </div>
  );
}
