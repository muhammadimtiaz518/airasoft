"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type Shop = {
  id: number;
  name: string;
  ownerName: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  isActive: boolean;
  createdAt: string;
  planName?: string;
  _count: { users: number };
  users: { username: string }[];
};

const inputBase =
  "w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200 focus:border-slate-300 transition-all";

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-CA", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

export default function AdminShopsPage() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [planId, setPlanId] = useState<string>("");
  const [plans, setPlans] = useState<{ id: number; name: string }[]>([]);
  const [creating, setCreating] = useState(false);

  const [maxShopsPerOwner, setMaxShopsPerOwner] = useState(10);
  const [savingConfig, setSavingConfig] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editOwnerName, setEditOwnerName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editIsActive, setEditIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [featuresId, setFeaturesId] = useState<number | null>(null);
  const [features, setFeatures] = useState({ aiPricing: true, luckyDraw: false, multiShop: true, cloudSync: false });
  const [savingFeatures, setSavingFeatures] = useState(false);

  const fetchConfig = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/config", { credentials: "include" });
      if (r.ok) {
        const d = await r.json();
        setMaxShopsPerOwner(d.maxShopsPerOwner ?? 10);
      }
    } catch {}
  }, []);

  const fetchPlans = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/plans", { credentials: "include" });
      if (r.ok) {
        const d = await r.json();
        setPlans(Array.isArray(d) ? d : []);
      }
    } catch {}
  }, []);

  const fetchShops = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/shops", { credentials: "include" });
      if (res.status === 403) {
        setError("Admin access required");
        setShops([]);
        return;
      }
      if (!res.ok) throw new Error("Failed to fetch shops");
      const data = await res.json();
      setShops(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load shops");
      setShops([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchShops();
    fetchConfig();
    fetchPlans();
  }, [fetchShops, fetchConfig, fetchPlans]);

  const saveConfig = async () => {
    setSavingConfig(true);
    try {
      const r = await fetch("/api/admin/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ maxShopsPerOwner }),
      });
      if (r.ok) fetchConfig();
    } finally {
      setSavingConfig(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !ownerName.trim() || !ownerEmail.trim() || !ownerPassword) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/shops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: name.trim(),
          ownerName: ownerName.trim(),
          ownerEmail: ownerEmail.trim(),
          ownerPassword,
          planId: planId ? Number(planId) : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to create shop");
        return;
      }
      setShowCreate(false);
      setName("");
      setOwnerName("");
      setOwnerEmail("");
      setOwnerPassword("");
      setPlanId("");
      fetchShops();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create shop");
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (shop: Shop) => {
    setEditingId(shop.id);
    setEditName(shop.name);
    setEditOwnerName(shop.ownerName ?? "");
    setEditPhone(shop.phone ?? "");
    setEditAddress(shop.address ?? "");
    setEditCity(shop.city ?? "");
    setEditIsActive(shop.isActive);
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const handleToggleDisable = async (shop: Shop) => {
    try {
      const res = await fetch(`/api/admin/shops/${shop.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ isActive: !shop.isActive }),
      });
      if (res.ok) fetchShops();
      else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Failed to update");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update");
    }
  };

  const openFeatures = async (shop: Shop) => {
    setFeaturesId(shop.id);
    try {
      const r = await fetch(`/api/admin/features?shopId=${shop.id}`, { credentials: "include" });
      if (r.ok) {
        const d = await r.json();
        setFeatures({
          aiPricing: d.aiPricing ?? true,
          luckyDraw: d.luckyDraw ?? false,
          multiShop: d.multiShop ?? true,
          cloudSync: d.cloudSync ?? false,
        });
      }
    } catch {
      setFeaturesId(null);
    }
  };

  const saveFeatures = async () => {
    if (!featuresId) return;
    setSavingFeatures(true);
    try {
      const r = await fetch("/api/admin/features", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ shopId: featuresId, ...features }),
      });
      if (r.ok) {
        setFeaturesId(null);
      }
    } finally {
      setSavingFeatures(false);
    }
  };

  const handleSave = async () => {
    if (editingId == null) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/shops/${editingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: editName.trim(),
          ownerName: editOwnerName.trim() || null,
          phone: editPhone.trim() || null,
          address: editAddress.trim() || null,
          city: editCity.trim() || null,
          isActive: editIsActive,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to update shop");
        return;
      }
      setEditingId(null);
      fetchShops();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update shop");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[200px]">
        <span className="text-slate-500">Loading shops…</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-semibold text-slate-900">Shop Management</h2>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors"
        >
          {showCreate ? "Cancel" : "+ Create Shop"}
        </button>
      </div>

      {error && (
        <div className="rounded-lg px-4 py-3 bg-rose-50 text-rose-700 text-sm">
          {error}
        </div>
      )}

      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-600 mb-1">Max shops per owner</label>
          <input
            type="number"
            min={1}
            max={100}
            value={maxShopsPerOwner}
            onChange={(e) => setMaxShopsPerOwner(parseInt(e.target.value, 10) || 1)}
            className="w-24 px-3 py-2 rounded border border-slate-200"
          />
        </div>
        <button
          type="button"
          onClick={saveConfig}
          disabled={savingConfig}
          className="px-4 py-2 rounded-lg bg-slate-800 text-white text-sm font-medium hover:bg-slate-700 disabled:opacity-50"
        >
          {savingConfig ? "Saving…" : "Save"}
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="p-6 rounded-xl border border-slate-200 bg-slate-50 space-y-4"
        >
          <h3 className="text-lg font-medium text-slate-900">Create New Shop</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1.5">Shop Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Downtown Mobile"
                required
                className={inputBase}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1.5">Owner Name</label>
              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="e.g. John Doe"
                required
                className={inputBase}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1.5">Owner Email</label>
              <input
                type="email"
                value={ownerEmail}
                onChange={(e) => setOwnerEmail(e.target.value)}
                placeholder="e.g. owner@example.com"
                required
                className={inputBase}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1.5">Owner Password</label>
              <input
                type="password"
                value={ownerPassword}
                onChange={(e) => setOwnerPassword(e.target.value)}
                placeholder="••••••••"
                required
                className={inputBase}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1.5">Plan</label>
              <select
                value={planId}
                onChange={(e) => setPlanId(e.target.value)}
                className={inputBase}
              >
                <option value="">No plan</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {creating ? "Creating…" : "Create Shop"}
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {featuresId != null && (
        <div className="p-6 rounded-xl border border-violet-200 bg-violet-50/50">
          <h3 className="font-medium text-slate-900 mb-3">Feature Flags — Shop #{featuresId}</h3>
          <div className="flex flex-wrap gap-4 mb-4">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={features.aiPricing}
                onChange={(e) => setFeatures((f) => ({ ...f, aiPricing: e.target.checked }))}
                className="rounded"
              />
              <span className="text-sm">AI Pricing</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={features.luckyDraw}
                onChange={(e) => setFeatures((f) => ({ ...f, luckyDraw: e.target.checked }))}
                className="rounded"
              />
              <span className="text-sm">Lucky Draw</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={features.multiShop}
                onChange={(e) => setFeatures((f) => ({ ...f, multiShop: e.target.checked }))}
                className="rounded"
              />
              <span className="text-sm">Multi-Shop</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={features.cloudSync}
                onChange={(e) => setFeatures((f) => ({ ...f, cloudSync: e.target.checked }))}
                className="rounded"
              />
              <span className="text-sm">Cloud Sync</span>
            </label>
          </div>
          <div className="flex gap-2">
            <button
              onClick={saveFeatures}
              disabled={savingFeatures}
              className="px-4 py-2 rounded-lg bg-violet-600 text-white text-sm font-medium hover:bg-violet-700 disabled:opacity-50"
            >
              {savingFeatures ? "Saving…" : "Save Features"}
            </button>
            <button
              onClick={() => setFeaturesId(null)}
              className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
            >
              Close
            </button>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Shop Name</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Owner</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Plan</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Status</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Created Date</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Actions</th>
            </tr>
          </thead>
          <tbody>
            {shops.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No shops yet. Create one above.
                </td>
              </tr>
            ) : (
              shops.map((shop) => (
                <tr key={shop.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                  {editingId === shop.id ? (
                    <>
                      <td className="px-4 py-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className={inputBase}
                          placeholder="Shop name"
                        />
                      </td>
                      <td className="px-4 py-2">
                        <input
                          type="text"
                          value={editOwnerName}
                          onChange={(e) => setEditOwnerName(e.target.value)}
                          className={inputBase}
                          placeholder="Owner"
                        />
                      </td>
                      <td className="px-4 py-2 text-slate-500">{shop.planName ?? "—"}</td>
                      <td className="px-4 py-2">
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={editIsActive}
                            onChange={(e) => setEditIsActive(e.target.checked)}
                          />
                          <span className="text-slate-600">Active</span>
                        </label>
                      </td>
                      <td className="px-4 py-2 text-slate-500">{formatDate(shop.createdAt)}</td>
                      <td className="px-4 py-2 text-right">
                        <button
                          onClick={handleSave}
                          disabled={saving}
                          className="px-3 py-1.5 text-emerald-600 hover:bg-emerald-50 rounded font-medium disabled:opacity-50"
                        >
                          Save
                        </button>
                        <button
                          onClick={cancelEdit}
                          className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded font-medium"
                        >
                          Cancel
                        </button>
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="px-4 py-3 font-medium text-slate-900">{shop.name}</td>
                      <td className="px-4 py-3 text-slate-600">{shop.ownerName ?? "—"}</td>
                      <td className="px-4 py-3 text-slate-600">{shop.planName ?? "—"}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                            shop.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {shop.isActive ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(shop.createdAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/admin/shops/${shop.id}`}
                          className="px-3 py-1.5 text-blue-600 hover:bg-blue-50 rounded font-medium mr-1"
                        >
                          View
                        </Link>
                        <button
                          onClick={() => startEdit(shop)}
                          className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded font-medium mr-1"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleToggleDisable(shop)}
                          className={`px-3 py-1.5 rounded font-medium ${
                            shop.isActive
                              ? "text-amber-600 hover:bg-amber-50"
                              : "text-emerald-600 hover:bg-emerald-50"
                          }`}
                        >
                          {shop.isActive ? "Disable" : "Enable"}
                        </button>
                      </td>
                    </>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
