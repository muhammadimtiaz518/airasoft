"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

type AccessoryProduct = {
  id: number;
  name: string;
  purchasePrice: number;
  salePrice: number;
  stockQuantity: number;
  lowStockAlert: number;
  category?: { id: number; name: string };
};

export default function AccessoriesInventoryPage() {
  const [products, setProducts] = useState<AccessoryProduct[]>([]);
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [editForm, setEditForm] = useState({ salePrice: "", stockQuantity: "" });
  const [deleting, setDeleting] = useState<number | null>(null);

  const fetchProducts = useCallback(async () => {
    const params = new URLSearchParams();
    if (categoryFilter) params.set("categoryId", categoryFilter);
    if (lowStockOnly) params.set("lowStock", "true");
    try {
      const res = await fetch(`/api/accessories/products?${params}`, { credentials: "include" });
      const data = await res.json();
      setProducts(Array.isArray(data) ? data : []);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, lowStockOnly]);

  useEffect(() => {
    setLoading(true);
    fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    fetch("/api/accessories/categories", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setCategories(Array.isArray(d) ? d : []))
      .catch(() => setCategories([]));
  }, []);

  const startEdit = (p: AccessoryProduct) => {
    setEditing(p.id);
    setEditForm({ salePrice: String(p.salePrice), stockQuantity: String(p.stockQuantity) });
  };

  const saveEdit = async () => {
    if (!editing) return;
    try {
      const res = await fetch(`/api/accessories/products/${editing}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          salePrice: parseFloat(editForm.salePrice) || 0,
          stockQuantity: parseInt(editForm.stockQuantity, 10) || 0,
        }),
      });
      if (res.ok) {
        setEditing(null);
        fetchProducts();
      }
    } catch {
      // ignore
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this accessory?")) return;
    setDeleting(id);
    try {
      const res = await fetch(`/api/accessories/products/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.ok) {
        setProducts((prev) => prev.filter((p) => p.id !== id));
      }
    } finally {
      setDeleting(null);
    }
  };

  const lowStockCount = products.filter(
    (p) => p.stockQuantity <= p.lowStockAlert
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/inventory" className="text-sm text-slate-500 hover:text-slate-700">
            ← Inventory
          </Link>
          <h1 className="text-xl font-semibold text-slate-900 mt-1">Accessories Inventory</h1>
          <p className="text-sm text-slate-500 mt-0.5">Add, edit price, update stock, delete.</p>
        </div>
        <Link
          href="/accessories/new"
          className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700"
        >
          + Add Accessory
        </Link>
      </div>

      {lowStockCount > 0 && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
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
          <div className="p-8 text-center text-slate-500">No accessories yet. Add one to get started.</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 font-medium text-slate-700">Name</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Category</th>
                <th className="text-right px-4 py-3 font-medium text-slate-700">Cost</th>
                <th className="text-right px-4 py-3 font-medium text-slate-700">Sale Price</th>
                <th className="text-right px-4 py-3 font-medium text-slate-700">Stock</th>
                <th className="text-right px-4 py-3 font-medium text-slate-700 w-48">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const isLow = p.stockQuantity <= p.lowStockAlert;
                const isEditing = editing === p.id;
                return (
                  <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                    <td className="px-4 py-3 font-medium">{p.name}</td>
                    <td className="px-4 py-3 text-slate-600">{p.category?.name ?? "—"}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(p.purchasePrice)}</td>
                    <td className="px-4 py-3 text-right">
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={editForm.salePrice}
                          onChange={(e) => setEditForm((f) => ({ ...f, salePrice: e.target.value }))}
                          className="w-24 px-2 py-1 text-right text-sm rounded border border-slate-200"
                        />
                      ) : (
                        formatCurrency(p.salePrice)
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isEditing ? (
                        <input
                          type="number"
                          min="0"
                          value={editForm.stockQuantity}
                          onChange={(e) => setEditForm((f) => ({ ...f, stockQuantity: e.target.value }))}
                          className="w-20 px-2 py-1 text-right text-sm rounded border border-slate-200"
                        />
                      ) : (
                        <span className={isLow ? "font-medium text-amber-600" : ""}>
                          {p.stockQuantity}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isEditing ? (
                        <div className="flex gap-2 justify-end">
                          <button
                            type="button"
                            onClick={saveEdit}
                            className="px-2 py-1 text-xs font-medium rounded bg-emerald-600 text-white hover:bg-emerald-700"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditing(null)}
                            className="px-2 py-1 text-xs font-medium rounded border border-slate-200"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex gap-2 justify-end">
                          <button
                            type="button"
                            onClick={() => startEdit(p)}
                            className="px-2 py-1 text-xs font-medium rounded border border-slate-200 hover:bg-slate-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p.id)}
                            disabled={deleting === p.id}
                            className="px-2 py-1 text-xs font-medium rounded text-rose-600 border border-rose-200 hover:bg-rose-50 disabled:opacity-50"
                          >
                            {deleting === p.id ? "…" : "Delete"}
                          </button>
                        </div>
                      )}
                    </td>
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
