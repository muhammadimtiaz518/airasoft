"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function AccessoriesPage() {
  const [products, setProducts] = useState<Record<string, unknown>[]>([]);
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams();
    if (categoryFilter) params.set("categoryId", categoryFilter);
    if (lowStockOnly) params.set("lowStock", "true");
    Promise.all([
      fetch(`/api/accessories/products?${params}`, { credentials: "include" }).then((r) => r.json()),
      fetch("/api/accessories/categories", { credentials: "include" }).then((r) => r.json()),
    ])
      .then(([prods, cats]) => {
        setProducts(Array.isArray(prods) ? prods : []);
        setCategories(Array.isArray(cats) ? cats : []);
      })
      .catch(() => {
        setProducts([]);
        setCategories([]);
      })
      .finally(() => setLoading(false));
  }, [categoryFilter, lowStockOnly]);

  const lowStockCount = products.filter(
    (p) => (p.stockQuantity as number) <= (p.lowStockAlert as number)
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Accessories</h1>
          <p className="text-sm text-slate-500 mt-0.5">Charger, cable, handsfree, power bank, covers</p>
        </div>
        <Link
          href="/accessories/new"
          className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700"
        >
          + Add Product
        </Link>
      </div>

      {lowStockCount > 0 && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
          {lowStockCount} product(s) below low stock alert.
        </div>
      )}

      <div className="flex gap-3 flex-wrap">
        <select
          className="px-3 py-2 text-sm rounded-lg border border-slate-200"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={lowStockOnly}
            onChange={(e) => setLowStockOnly(e.target.checked)}
            className="rounded border-slate-300"
          />
          <span className="text-sm text-slate-700">Low stock only</span>
        </label>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading…</div>
        ) : products.length === 0 ? (
          <div className="p-8 text-center text-slate-500">No accessories yet.</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 font-medium text-slate-700">Product</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Category</th>
                <th className="text-right px-4 py-3 font-medium text-slate-700">Purchase</th>
                <th className="text-right px-4 py-3 font-medium text-slate-700">Sale</th>
                <th className="text-right px-4 py-3 font-medium text-slate-700">Stock</th>
                <th className="text-right px-4 py-3 font-medium text-slate-700">Alert</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const isLow = (p.stockQuantity as number) <= (p.lowStockAlert as number);
                return (
                  <tr key={String(p.id)} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium">{String(p.name)}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {(p.category as { name?: string })?.name ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-right">{formatCurrency(Number(p.purchasePrice ?? 0))}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(Number(p.salePrice ?? 0))}</td>
                    <td className={`px-4 py-3 text-right font-medium ${isLow ? "text-amber-600" : ""}`}>
                      {Number(p.stockQuantity ?? 0)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-500">{Number(p.lowStockAlert ?? 3)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
