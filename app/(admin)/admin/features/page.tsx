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
  const [pushTarget, setPushTarget] = useState<"all" | "shop">("all");
  const [pushShopId, setPushShopId] = useState<string>("");
  const [pushType, setPushType] = useState<"info" | "warning" | "update">("info");
  const [pushMessage, setPushMessage] = useState("");
  const [pushTitle, setPushTitle] = useState("Admin Notice");
  const [pushBusy, setPushBusy] = useState(false);
  const [pushResult, setPushResult] = useState<string | null>(null);
  const [remoteControls, setRemoteControls] = useState({
    posEnabled: true,
    scannerEnabled: true,
    salesEnabled: true,
  });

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

  const handleSendPush = async () => {
    setPushResult(null);
    if (!pushMessage.trim()) {
      setPushResult("Message is required.");
      return;
    }
    if (pushTarget === "shop" && !pushShopId) {
      setPushResult("Please select a target shop.");
      return;
    }
    setPushBusy(true);
    try {
      const res = await fetch("/api/admin/push-control", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          target: pushTarget,
          shopId: pushTarget === "shop" ? Number(pushShopId) : undefined,
          type: pushType,
          title: pushTitle.trim() || "Admin Notice",
          message: pushMessage.trim(),
          controls: remoteControls,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPushResult(data.error ?? "Failed to send");
        return;
      }
      setPushResult(`Sent successfully to ${data.affectedShops ?? 0} shop(s).`);
      setPushMessage("");
    } catch (e) {
      setPushResult(e instanceof Error ? e.message : "Failed to send");
    } finally {
      setPushBusy(false);
    }
  };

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

      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
        <h3 className="text-lg font-semibold text-slate-900">Admin Push Control</h3>
        <p className="text-sm text-slate-600">
          Broadcast instant control message to all shops or a specific shop.
        </p>

        <div className="grid gap-3 md:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-slate-600">Target</span>
            <select
              value={pushTarget}
              onChange={(e) => setPushTarget(e.target.value === "shop" ? "shop" : "all")}
              className="px-3 py-2 rounded-lg border border-slate-200"
            >
              <option value="all">All shops</option>
              <option value="shop">Specific shop</option>
            </select>
          </label>

          {pushTarget === "shop" ? (
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-slate-600">Shop</span>
              <select
                value={pushShopId}
                onChange={(e) => setPushShopId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200"
              >
                <option value="">Select shop</option>
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-slate-600">Message type</span>
              <select
                value={pushType}
                onChange={(e) => setPushType(e.target.value as "info" | "warning" | "update")}
                className="px-3 py-2 rounded-lg border border-slate-200"
              >
                <option value="info">Info</option>
                <option value="warning">Warning</option>
                <option value="update">Update</option>
              </select>
            </label>
          )}
        </div>

        {pushTarget === "shop" && (
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-slate-600">Message type</span>
            <select
              value={pushType}
              onChange={(e) => setPushType(e.target.value as "info" | "warning" | "update")}
              className="px-3 py-2 rounded-lg border border-slate-200"
            >
              <option value="info">Info</option>
              <option value="warning">Warning</option>
              <option value="update">Update</option>
            </select>
          </label>
        )}

        <label className="flex flex-col gap-1 text-sm">
          <span className="text-slate-600">Title</span>
          <input
            value={pushTitle}
            onChange={(e) => setPushTitle(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200"
            placeholder="Admin Notice"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="text-slate-600">Message</span>
          <textarea
            value={pushMessage}
            onChange={(e) => setPushMessage(e.target.value)}
            rows={4}
            className="px-3 py-2 rounded-lg border border-slate-200"
            placeholder="Write your message..."
          />
        </label>

        <div className="space-y-2">
          <p className="text-sm font-medium text-slate-700">Remote Feature Control</p>
          <div className="grid gap-2 md:grid-cols-3">
            {[
              { key: "posEnabled", label: "Enable POS" },
              { key: "scannerEnabled", label: "Enable Scanner" },
              { key: "salesEnabled", label: "Enable Sales" },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={remoteControls[item.key as keyof typeof remoteControls]}
                  onChange={(e) =>
                    setRemoteControls((prev) => ({
                      ...prev,
                      [item.key]: e.target.checked,
                    }))
                  }
                />
              </label>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSendPush}
            disabled={pushBusy}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium disabled:opacity-50"
          >
            {pushBusy ? "Sending..." : "Send"}
          </button>
          {pushResult ? <span className="text-sm text-slate-600">{pushResult}</span> : null}
        </div>
      </div>
    </div>
  );
}
