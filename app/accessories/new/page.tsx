"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const inputBase = "w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-slate-300";
const labelBase = "block text-sm font-medium text-slate-700 mb-1";

export default function NewAccessoryPage() {
  const router = useRouter();
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: "",
    categoryId: "",
    purchasePrice: "0",
    salePrice: "0",
    stockQuantity: "0",
    lowStockAlert: "3",
  });

  const fetchCategories = useCallback(async () => {
    setCategoriesLoading(true);
    try {
      const res = await fetch("/api/categories", { credentials: "include" });
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];
      setCategories(list.map((c: { id: number; name: string }) => ({ id: c.id, name: c.name })));
    } catch {
      setCategories([]);
    } finally {
      setCategoriesLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const nameErr = !form.name.trim() ? "Product name is required." : null;
    const catErr = !form.categoryId || parseInt(form.categoryId, 10) < 1 ? "Please select a category." : null;
    const purchasePrice = parseFloat(form.purchasePrice);
    const salePrice = parseFloat(form.salePrice);
    const purchaseErr = !Number.isFinite(purchasePrice) || purchasePrice < 0 ? "Purchase price must be zero or greater." : null;
    const saleErr = !Number.isFinite(salePrice) || salePrice < 0 ? "Sale price must be zero or greater." : null;

    const firstErr = nameErr ?? catErr ?? purchaseErr ?? saleErr;
    if (firstErr) {
      setError(firstErr);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/accessories/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ...form,
          categoryId: parseInt(form.categoryId, 10),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError((data as { error?: string }).error ?? "Something went wrong. Please try again.");
        return;
      }
      router.push("/accessories");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl">
      <Link href="/accessories" className="text-sm text-slate-500 hover:text-slate-700 mb-4 inline-block">
        ← Accessories
      </Link>
      <h1 className="text-xl font-semibold text-slate-900 mb-6">Add Accessory Product</h1>

      {error && (
        <div className="mb-4 rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelBase}>Product Name *</label>
          <input
            type="text"
            className={inputBase}
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            required
            placeholder="e.g. USB-C Fast Charger"
          />
        </div>
        <div>
          <label className={labelBase}>Category *</label>
          <select
            className={inputBase}
            value={form.categoryId}
            onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
            required
            disabled={categoriesLoading}
          >
            <option value="">{categoriesLoading ? "Loading…" : "— Select —"}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelBase}>Purchase Price</label>
            <input
              type="number"
              step="0.01"
              className={inputBase}
              value={form.purchasePrice}
              onChange={(e) => setForm((f) => ({ ...f, purchasePrice: e.target.value }))}
            />
          </div>
          <div>
            <label className={labelBase}>Sale Price</label>
            <input
              type="number"
              step="0.01"
              className={inputBase}
              value={form.salePrice}
              onChange={(e) => setForm((f) => ({ ...f, salePrice: e.target.value }))}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelBase}>Stock Quantity</label>
            <input
              type="number"
              min="0"
              className={inputBase}
              value={form.stockQuantity}
              onChange={(e) => setForm((f) => ({ ...f, stockQuantity: e.target.value }))}
            />
          </div>
          <div>
            <label className={labelBase}>Low Stock Alert</label>
            <input
              type="number"
              min="0"
              className={inputBase}
              value={form.lowStockAlert}
              onChange={(e) => setForm((f) => ({ ...f, lowStockAlert: e.target.value }))}
            />
          </div>
        </div>
        <div className="flex gap-3 pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
          >
            {saving ? "Creating…" : "Create"}
          </button>
          <Link
            href="/accessories"
            className="px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
