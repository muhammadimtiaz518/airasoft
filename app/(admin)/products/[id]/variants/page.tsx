"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

type Variant = {
  id: number;
  sku: string;
  ram: string | null;
  storage: string | null;
  color: string | null;
  defaultPurchasePrice: number;
  defaultSalePrice: number;
  walkInPrice: number | null;
  dealerPrice: number | null;
  vipDealerPrice: number | null;
  _count: { inventory: number };
  priceHistory: { purchasePrice: number; salePrice: number; createdAt: string }[];
};

type Product = { id: number; name: string };

const inputBase =
  "w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-200 focus:border-slate-300";

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

function formatDate(s: string): string {
  try {
    return new Date(s).toLocaleDateString("en-CA", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return s;
  }
}

export default function ProductVariantsPage() {
  const params = useParams();
  const productId = params.id as string;
  const [product, setProduct] = useState<Product | null>(null);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [loading, setLoading] = useState(true);
  const [sku, setSku] = useState("");
  const [ram, setRam] = useState("");
  const [storage, setStorage] = useState("");
  const [color, setColor] = useState("");
  const [defaultPurchasePrice, setDefaultPurchasePrice] = useState("");
  const [defaultSalePrice, setDefaultSalePrice] = useState("");
  const [walkInPrice, setWalkInPrice] = useState("");
  const [dealerPrice, setDealerPrice] = useState("");
  const [vipDealerPrice, setVipDealerPrice] = useState("");
  const [creating, setCreating] = useState(false);
  const [editingVariantId, setEditingVariantId] = useState<number | null>(null);

  const fetchData = useCallback(async () => {
    if (!productId) return;
    setLoading(true);
    try {
      const [productsRes, variantsRes] = await Promise.all([
        fetch("/api/products"),
        fetch(`/api/products/${productId}/variants`),
      ]);
      const products = await productsRes.json();
      const vars = await variantsRes.json();
      const p = products.find((x: Product) => x.id === Number(productId));
      setProduct(p ?? null);
      setVariants(vars);
    } catch (err) {
      console.error(err);
      setVariants([]);
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const s = sku.trim();
    if (!s) return;
    setCreating(true);
    try {
      const res = await fetch(`/api/products/${productId}/variants`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: s,
          ram: ram.trim() || null,
          storage: storage.trim() || null,
          color: color.trim() || null,
          defaultPurchasePrice: Number(defaultPurchasePrice) || 0,
          defaultSalePrice: Number(defaultSalePrice) || 0,
          walkInPrice: walkInPrice ? Number(walkInPrice) : null,
          dealerPrice: dealerPrice ? Number(dealerPrice) : null,
          vipDealerPrice: vipDealerPrice ? Number(vipDealerPrice) : null,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed to create");
      }
      setSku("");
      setRam("");
      setStorage("");
      setColor("");
      setDefaultPurchasePrice("");
      setDefaultSalePrice("");
      setWalkInPrice("");
      setDealerPrice("");
      setVipDealerPrice("");
      fetchData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to create variant");
    } finally {
      setCreating(false);
    }
  };

  const variantLabel = (v: Variant): string => {
    return [v.ram, v.storage, v.color].filter(Boolean).join(" / ") || v.sku;
  };

  const handleUpdateVariantPrice = async (
    variantId: number,
    field: "walkInPrice" | "dealerPrice" | "vipDealerPrice",
    value: number | null
  ) => {
    try {
      const res = await fetch(
        `/api/products/${productId}/variants/${variantId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ [field]: value }),
        }
      );
      if (!res.ok) throw new Error("Failed to update");
      setEditingVariantId(null);
      fetchData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to update");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/products"
          className="text-sm font-medium text-slate-500 hover:text-slate-700 mb-1 inline-block"
        >
          ← Products
        </Link>
        <h1 className="text-xl font-semibold text-slate-900">
          {product?.name ?? "Product"} — Variants
        </h1>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h3 className="text-sm font-semibold text-slate-700 mb-4">Add Variant</h3>
        <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">SKU *</label>
            <input
              type="text"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              className={inputBase}
              placeholder="e.g. IP15-128-BLK"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">RAM</label>
            <input
              type="text"
              value={ram}
              onChange={(e) => setRam(e.target.value)}
              className={inputBase}
              placeholder="e.g. 8GB"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Storage</label>
            <input
              type="text"
              value={storage}
              onChange={(e) => setStorage(e.target.value)}
              className={inputBase}
              placeholder="e.g. 128GB"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Color</label>
            <input
              type="text"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className={inputBase}
              placeholder="e.g. Black"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Default Purchase Price</label>
            <input
              type="number"
              step="0.01"
              value={defaultPurchasePrice}
              onChange={(e) => setDefaultPurchasePrice(e.target.value)}
              className={inputBase}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Default Sale Price</label>
            <input
              type="number"
              step="0.01"
              value={defaultSalePrice}
              onChange={(e) => setDefaultSalePrice(e.target.value)}
              className={inputBase}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Walk-in Price</label>
            <input
              type="number"
              step="0.01"
              value={walkInPrice}
              onChange={(e) => setWalkInPrice(e.target.value)}
              className={inputBase}
              placeholder="Same as default"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Dealer Price</label>
            <input
              type="number"
              step="0.01"
              value={dealerPrice}
              onChange={(e) => setDealerPrice(e.target.value)}
              className={inputBase}
              placeholder="Same as default"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">VIP Dealer Price</label>
            <input
              type="number"
              step="0.01"
              value={vipDealerPrice}
              onChange={(e) => setVipDealerPrice(e.target.value)}
              className={inputBase}
              placeholder="Optional"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={creating || !sku.trim()}
              className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {creating ? "Adding…" : "Add Variant"}
            </button>
          </div>
        </form>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-4 py-3 font-medium text-slate-600">SKU</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Spec</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Purchase</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Walk-in</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Dealer</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">VIP Dealer</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Stock</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Price History</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  Loading…
                </td>
              </tr>
            ) : variants.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  No variants yet. Add one above.
                </td>
              </tr>
            ) : (
              variants.map((v) => (
                <tr key={v.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                  <td className="px-4 py-3 text-slate-800 font-medium font-mono">{v.sku}</td>
                  <td className="px-4 py-3 text-slate-600">{variantLabel(v)}</td>
                  <td className="px-4 py-3 text-right">{formatCurrency(v.defaultPurchasePrice)}</td>
                  <td className="px-4 py-3 text-right">
                    {editingVariantId === v.id ? (
                      <input
                        type="number"
                        step="0.01"
                        defaultValue={v.walkInPrice ?? v.defaultSalePrice}
                        onBlur={(e) => {
                          const val = e.target.value;
                          handleUpdateVariantPrice(v.id, "walkInPrice", val ? Number(val) : null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            const val = (e.target as HTMLInputElement).value;
                            handleUpdateVariantPrice(v.id, "walkInPrice", val ? Number(val) : null);
                          }
                          if (e.key === "Escape") setEditingVariantId(null);
                        }}
                        className="w-20 px-2 py-1 text-right text-sm border rounded"
                        autoFocus
                      />
                    ) : (
                      <span
                        onClick={() => setEditingVariantId(v.id)}
                        className="cursor-pointer hover:bg-slate-100 rounded px-1"
                        title="Click to edit"
                      >
                        {v.walkInPrice != null ? formatCurrency(v.walkInPrice) : formatCurrency(v.defaultSalePrice)}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {v.dealerPrice != null ? formatCurrency(v.dealerPrice) : formatCurrency(v.defaultSalePrice)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {v.vipDealerPrice != null ? formatCurrency(v.vipDealerPrice) : "—"}
                  </td>
                  <td className="px-4 py-3 text-right font-medium">{v._count.inventory}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {v.priceHistory.length > 0 ? (
                      <span className="text-xs">
                        {v.priceHistory.length} record(s), latest {formatDate(v.priceHistory[0].createdAt)}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
