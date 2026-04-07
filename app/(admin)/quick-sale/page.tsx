"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";

type QuickSaleProduct = {
  id: string;
  type: "mobile" | "tablet" | "used_phone" | "accessory";
  name: string;
  displayName: string;
  salePrice: number;
  stockQuantity: number;
  variantId?: number;
  accessoryProductId?: number;
  usedPhoneId?: number;
  sku?: string;
  purchasePrice?: number;
  imageUrl?: string;
};

const FILTERS = [
  { key: "all", label: "All Products" },
  { key: "mobile", label: "Mobiles" },
  { key: "used_phone", label: "Used Phones" },
  { key: "accessory", label: "Accessories" },
  { key: "tablet", label: "Tablets" },
];

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

const PLACEHOLDER_IMG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Crect fill='%23e2e8f0' width='120' height='120'/%3E%3Cpath fill='%2394a3b8' d='M60 30c-8.3 0-15 6.7-15 15s6.7 15 15 15 15-6.7 15-15-6.7-15-15-15zm0 24c-5 0-9-4-9-9s4-9 9-9 9 4 9 9-4 9-9 9z'/%3E%3Cpath fill='%2394a3b8' d='M75 75H45c-8.3 0-15-6.7-15-15v-15h60v15c0 8.3-6.7 15-15 15z'/%3E%3C/svg%3E";

export default function QuickSalePage() {
  const router = useRouter();
  const [products, setProducts] = useState<QuickSaleProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [imeiModal, setImeiModal] = useState<{
    product: QuickSaleProduct;
    imeis: { id: number; imei: string | null }[];
    loading: boolean;
  } | null>(null);
  const [imeiSearch, setImeiSearch] = useState("");
  const [usedPhoneSellModal, setUsedPhoneSellModal] = useState<{
    product: QuickSaleProduct;
    salePrice: string;
    selling: boolean;
  } | null>(null);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      if (filter !== "all") params.set("type", filter);
      const res = await fetch(`/api/quick-sale/products?${params}`, { credentials: "include" });
      const data = await res.json();
      setProducts(Array.isArray(data) ? data : []);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [search, filter]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleProductClick = async (product: QuickSaleProduct) => {
    if (product.type === "accessory") {
      sessionStorage.setItem(
        "quickSalePreload",
        JSON.stringify({
          accessory: {
            id: product.accessoryProductId,
            name: product.name,
            salePrice: product.salePrice,
            purchasePrice: product.purchasePrice ?? 0,
            quantity: 1,
          },
        })
      );
      router.push("/pos");
      return;
    }

    if (product.type === "used_phone") {
      setUsedPhoneSellModal({
        product,
        salePrice: String(product.salePrice),
        selling: false,
      });
      return;
    }

    if (product.variantId && (product.type === "mobile" || product.type === "tablet")) {
      setImeiModal({ product, imeis: [], loading: true });
      try {
        const res = await fetch(
          `/api/inventory?status=IN_STOCK&variantId=${product.variantId}`,
          { credentials: "include" }
        );
        const items = await res.json();
        setImeiModal((prev) =>
          prev
            ? {
                ...prev,
                imeis: items
                  .map((i: { id: number; imei: string | null }) => ({ id: i.id, imei: i.imei }))
                  .filter((i: { imei: string | null }) => i.imei),
                loading: false,
              }
            : null
        );
      } catch {
        setImeiModal((prev) => (prev ? { ...prev, imeis: [], loading: false } : null));
      }
    }
  };

  const handleImeiSelect = (inventoryId: number, imei: string) => {
    if (!imeiModal) return;
    sessionStorage.setItem(
      "quickSalePreload",
      JSON.stringify({
        imei,
        variantId: imeiModal.product.variantId,
      })
    );
    setImeiModal(null);
    router.push("/pos");
  };

  const handleImeiScan = () => {
    if (!imeiModal) return;
    sessionStorage.setItem(
      "quickSalePreload",
      JSON.stringify({
        scanMode: true,
        variantId: imeiModal.product.variantId,
      })
    );
    setImeiModal(null);
    router.push("/pos");
  };

  const handleUsedPhoneSell = async () => {
    if (!usedPhoneSellModal || !usedPhoneSellModal.product.usedPhoneId) return;
    const price = parseFloat(usedPhoneSellModal.salePrice);
    if (price <= 0) return;
    setUsedPhoneSellModal((prev) => prev ? { ...prev, selling: true } : null);
    try {
      const res = await fetch(`/api/used-phones/${usedPhoneSellModal.product.usedPhoneId}/sell`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ salePrice: price }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setUsedPhoneSellModal(null);
      fetchProducts();
    } catch (err) {
      setUsedPhoneSellModal((prev) =>
        prev ? { ...prev, selling: false } : null
      );
      alert(err instanceof Error ? err.message : "Failed to record sale");
    }
  };

  const filteredImeis = imeiModal
    ? imeiModal.imeis.filter(
        (i) =>
          !imeiSearch.trim() ||
          (i.imei && i.imei.includes(imeiSearch.trim()))
      )
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <Link
          href="/pos"
          className="text-sm font-medium text-slate-500 hover:text-slate-700"
        >
          ← POS
        </Link>
        <h1 className="text-xl font-bold text-slate-900">Quick Sale</h1>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <input
          type="search"
          placeholder="Search by model name or product name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 px-4 py-3 rounded-xl border-2 border-slate-200 bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-300 focus:border-slate-400"
        />
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`px-4 py-2.5 rounded-xl text-sm font-medium transition-colors min-w-[100px] touch-manipulation ${
                filter === f.key
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <span className="text-slate-500">Loading products…</span>
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 py-16 text-center">
          <p className="text-slate-600">No products found.</p>
          <p className="text-sm text-slate-500 mt-1">
            Try adjusting your search or filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {products.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleProductClick(p)}
              className="group flex flex-col rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-sm hover:border-slate-300 hover:shadow-md transition-all text-left touch-manipulation active:scale-[0.98]"
            >
              <div className="aspect-square rounded-xl bg-slate-100 overflow-hidden mb-3 flex items-center justify-center relative">
                <Image
                  src={p.imageUrl || PLACEHOLDER_IMG}
                  alt={p.displayName}
                  fill
                  className="object-contain"
                  unoptimized={!p.imageUrl || p.imageUrl.startsWith("data:")}
                  sizes="(max-width: 768px) 50vw, 200px"
                />
              </div>
              <p className="font-semibold text-slate-900 text-sm line-clamp-2 group-hover:text-slate-700">
                {p.displayName}
              </p>
              <p className="mt-1 text-slate-600 font-medium">
                {formatCurrency(p.salePrice)}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Stock: {p.stockQuantity}
              </p>
              <span className="mt-2 text-xs font-medium text-emerald-600">
                Tap to sell →
              </span>
            </button>
          ))}
        </div>
      )}

      {/* IMEI Selection Modal */}
      {imeiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                Select IMEI — {imeiModal.product.displayName}
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Choose an IMEI or scan to add to POS
              </p>
              <input
                type="text"
                placeholder="Search IMEI..."
                value={imeiSearch}
                onChange={(e) => setImeiSearch(e.target.value)}
                className="mt-3 w-full px-4 py-2 rounded-lg border border-slate-200 text-slate-800"
              />
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {imeiModal.loading ? (
                <p className="text-slate-500">Loading…</p>
              ) : filteredImeis.length === 0 ? (
                <p className="text-slate-500">No IMEI available.</p>
              ) : (
                <div className="space-y-2">
                  {filteredImeis.map((i) => (
                    <button
                      key={i.id}
                      type="button"
                      onClick={() => handleImeiSelect(i.id, i.imei || "")}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 text-left font-mono text-sm hover:bg-slate-50 transition-colors touch-manipulation"
                    >
                      {i.imei || `#${i.id}`}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="p-4 border-t border-slate-200 flex gap-3">
              <button
                type="button"
                onClick={handleImeiScan}
                className="flex-1 px-4 py-3 rounded-xl bg-slate-900 text-white font-medium hover:bg-slate-800"
              >
                Scan IMEI
              </button>
              <button
                type="button"
                onClick={() => setImeiModal(null)}
                className="px-4 py-3 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Used Phone Sell Modal */}
      {usedPhoneSellModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
            <h2 className="text-lg font-semibold text-slate-900">
              Sell Used Phone — {usedPhoneSellModal.product.displayName}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Enter sale price to complete
            </p>
            <input
              type="number"
              step="0.01"
              min="0"
              value={usedPhoneSellModal.salePrice}
              onChange={(e) =>
                setUsedPhoneSellModal((prev) =>
                  prev ? { ...prev, salePrice: e.target.value } : null
                )
              }
              className="mt-4 w-full px-4 py-3 rounded-xl border-2 border-slate-200 text-slate-800"
              placeholder="Sale price"
            />
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={handleUsedPhoneSell}
                disabled={usedPhoneSellModal.selling}
                className="flex-1 px-4 py-3 rounded-xl bg-emerald-600 text-white font-medium hover:bg-emerald-700 disabled:opacity-50"
              >
                {usedPhoneSellModal.selling ? "Selling…" : "Complete Sale"}
              </button>
              <button
                type="button"
                onClick={() => setUsedPhoneSellModal(null)}
                className="px-4 py-3 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
