"use client";

import React, { useState, useEffect, useCallback } from "react";

type Feature = { id: number; code: string; name: string };
type Shop = { id: number; name: string };

export default function AdminFeaturesPage() {
  const [features, setFeatures] = useState<Feature[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedShopId, setSelectedShopId] = useState<string>("");
  const [toggles, setToggles] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchFeatures = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/features", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setFeatures(Array.isArray(data) ? data : []);
      }
    } catch {
      setFeatures([]);
    }
  }, []);

  const fetchShops = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/shops", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setShops(Array.isArray(data) ? data : []);
      }
    } catch {
      setShops([]);
    }
  }, []);

  const fetchShopFeatures = useCallback(
    async (shopId: string) => {
      if (!shopId) {
        setToggles({});
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/admin/features?shopId=${shopId}`, {
          credentials: "include",
        });
        if (res.ok) {
          const data = await res.json();
          setToggles(typeof data === "object" && data !== null ? data : {});
        } else {
          setToggles({});
        }
      } catch {
        setToggles({});
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchFeatures();
    fetchShops();
  }, [fetchFeatures, fetchShops]);

  useEffect(() => {
    fetchShopFeatures(selectedShopId);
  }, [selectedShopId, fetchShopFeatures]);

  const setToggle = (code: string, enabled: boolean) => {
    setToggles((prev) => ({ ...prev, [code]: enabled }));
  };

  const handleSave = async () => {
    if (!selectedShopId) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/features", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          shopId: parseInt(selectedShopId, 10),
          features: toggles,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to save");
        return;
      }
      setToggles(typeof data === "object" && data !== null ? data : toggles);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const selectedShop = shops.find((s) => String(s.id) === selectedShopId);

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-xl font-semibold text-slate-900">Feature Control</h2>
      <p className="text-slate-600 text-sm">
        Enable or disable modules per shop. Disabled features are hidden from the menu and blocked in the API.
      </p>

      {error && (
        <div className="rounded-lg px-4 py-3 bg-rose-50 text-rose-700 text-sm">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-slate-600">Shop</span>
          <select
            value={selectedShopId}
            onChange={(e) => setSelectedShopId(e.target.value)}
            className="min-w-[200px] px-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-200"
          >
            <option value="">Select a shop</option>
            {shops.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        {selectedShopId && (
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="mt-6 px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
        )}
      </div>

      {selectedShopId && (
        <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
            <h3 className="font-medium text-slate-900">
              Features for {selectedShop?.name ?? "Shop"}
            </h3>
          </div>
          {loading ? (
            <div className="px-4 py-8 text-center text-slate-500">Loading…</div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {features.map((f) => (
                <li
                  key={f.id}
                  className="flex items-center justify-between px-4 py-3 hover:bg-slate-50/50"
                >
                  <span className="font-medium text-slate-900">{f.name}</span>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <span className="text-sm text-slate-500">
                      {toggles[f.code] !== false ? "ON" : "OFF"}
                    </span>
                    <input
                      type="checkbox"
                      checked={toggles[f.code] !== false}
                      onChange={(e) => setToggle(f.code, e.target.checked)}
                      className="rounded border-slate-300 text-slate-900 focus:ring-slate-500"
                    />
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {!selectedShopId && shops.length > 0 && (
        <p className="text-slate-500 text-sm">Select a shop to manage its features.</p>
      )}
      {!selectedShopId && shops.length === 0 && (
        <p className="text-slate-500 text-sm">No shops found. Create a shop first.</p>
      )}
      {features.length === 0 && (
        <p className="text-slate-500 text-sm">
          No features defined. Run <code className="bg-slate-100 px-1 rounded">npm run db:seed-features</code> to seed POS, Accessories, Lucky Draw, etc.
        </p>
      )}
    </div>
  );
}
