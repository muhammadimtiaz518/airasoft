"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

type InventoryItemRow = {
  id: number;
  variantId: number;
  imei: string | null;
  purchasePrice: number;
  status: string;
  variant: {
    id: number;
    sku: string;
    ram: string | null;
    storage: string | null;
    color: string | null;
    product: { id: number; name: string };
  };
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

function variantLabel(v: InventoryItemRow["variant"]): string {
  const parts = [v.product.name, v.sku];
  if (v.ram || v.storage || v.color) {
    parts.push([v.ram, v.storage, v.color].filter(Boolean).join(" / "));
  }
  return parts.filter(Boolean).join(" — ");
}

function InventoryContent() {
  const searchParams = useSearchParams();
  const imeiFromUrl = searchParams.get("imei") ?? "";
  const [items, setItems] = useState<InventoryItemRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [productFilter, setProductFilter] = useState<string>("");
  const [imeiFilter, setImeiFilter] = useState(imeiFromUrl);
  const [products, setProducts] = useState<{ id: number; name: string }[]>([]);

  useEffect(() => {
    setImeiFilter(imeiFromUrl);
  }, [imeiFromUrl]);

  const fetchInventory = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter === "IN_STOCK" || statusFilter === "SOLD") {
        params.set("status", statusFilter);
      }
      if (productFilter) params.set("productId", productFilter);
      if (imeiFilter.trim()) params.set("imei", imeiFilter.trim());
      const res = await fetch(`/api/inventory?${params}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setItems(data);
    } catch (err) {
      console.error(err);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, productFilter, imeiFilter]);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  useEffect(() => {
    fetch("/api/products", { credentials: "include" })
      .then((r) => r.json())
      .then((data: { id: number; name: string }[]) => {
        setProducts(data.map((p) => ({ id: p.id, name: p.name })));
      })
      .catch(() => setProducts([]));
  }, []);

  const byVariant = items.reduce(
    (acc, i) => {
      const key = i.variantId;
      if (!acc[key]) acc[key] = 0;
      acc[key] += 1;
      return acc;
    },
    {} as Record<number, number>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-lg font-semibold text-slate-900">Inventory</h2>
        <div className="flex gap-2">
          <Link
            href="/inventory/accessories"
            className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            Accessories
          </Link>
          <Link
            href="/inventory/audit"
            className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            Stock Audit
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-4 items-center">
        <label className="flex items-center gap-2 text-sm text-slate-600">
          IMEI:
          <input
            type="text"
            value={imeiFilter}
            onChange={(e) => setImeiFilter(e.target.value)}
            placeholder="Search IMEI..."
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 w-40"
          />
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          Status:
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-800"
          >
            <option value="">All</option>
            <option value="IN_STOCK">In Stock</option>
            <option value="SOLD">Sold</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          Product:
          <select
            value={productFilter}
            onChange={(e) => setProductFilter(e.target.value)}
            className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-800"
          >
            <option value="">All</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-4 py-3 font-medium text-slate-600">Product / Variant</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">IMEI</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Purchase Price</th>
              <th className="text-center px-4 py-3 font-medium text-slate-600">Status</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Stock (Variant)</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                  Loading...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                  No inventory items. Add purchases to see them here.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-slate-100 hover:bg-slate-50/50"
                >
                  <td className="px-4 py-3 text-slate-800 font-medium">
                    {variantLabel(item.variant)}
                  </td>
                  <td className="px-4 py-3 text-slate-600 font-mono text-xs">
                    {item.imei ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-800">
                    {formatCurrency(item.purchasePrice)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                        item.status === "IN_STOCK"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right text-slate-600">
                    {byVariant[item.variantId] ?? 0}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        {items.length > 0 && (
          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 text-sm font-medium text-slate-600">
            Total: {items.length} item(s)
          </div>
        )}
      </div>
    </div>
  );
}

export default function InventoryPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-[300px]">
        <span className="text-slate-500">Loading inventory…</span>
      </div>
    }>
      <InventoryContent />
    </Suspense>
  );
}
