"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type ShopCredential = { username: string; plainPassword?: string | null };

type Shop = {
  id: number;
  name: string;
  ownerName: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  isActive: boolean;
  createdAt: string;
  _count: { users: number };
  owner?: ShopCredential | null;
  users: ShopCredential[];
  licenses: { id: number; expiryDate: string | null; status: string }[];
};

/** Prefer the tenant user row (this shop's OWNER/SHOP_ADMIN). `shop.owner` can point at the wrong user if ownerId is stale or shared. */
function getShopOwnerCred(shop: Shop): ShopCredential | null {
  if (shop.users?.[0]?.username) return shop.users[0];
  if (shop.owner?.username) return shop.owner;
  return null;
}

const inputBase =
  "w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200 focus:border-slate-300 transition-all";

function previewAutoUsername(ownerName: string, shops: Shop[]): string {
  const first = ownerName.trim().split(/\s+/)[0] || "owner";
  const base = first.toLowerCase().replace(/[^a-z0-9]/g, "") || "owner";
  const usernames = shops.flatMap((s) => {
    const c = getShopOwnerCred(s);
    return c?.username ? [(c.username || "").toLowerCase()] : [];
  });
  let max = 0;
  for (const u of usernames) {
    const m = u.match(new RegExp(`^${base}(\\d+)$`));
    if (!m) continue;
    const n = Number(m[1]);
    if (Number.isFinite(n)) max = Math.max(max, n);
  }
  return `${base}${String(max + 1).padStart(2, "0")}`;
}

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

function formatShopId(id: number): string {
  return `SHOP${String(id).padStart(3, "0")}`;
}

export default function AdminShopsPage() {
  const router = useRouter();
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [generatePasswordOnCreate, setGeneratePasswordOnCreate] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [licenseDuration, setLicenseDuration] = useState<string>("YEAR_1");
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
  const [licenseModal, setLicenseModal] = useState<{ shopId: number; shopName: string; licenseKey: string } | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [createdModal, setCreatedModal] = useState<{
    shopId: number;
    shopCode: string;
    shopName: string;
    username: string;
    password: string;
    licenseKey: string | null;
  } | null>(null);
  const [deletingShopId, setDeletingShopId] = useState<number | null>(null);
  const [showPlain, setShowPlain] = useState<Record<number, boolean>>({});
  const [resettingFor, setResettingFor] = useState<number | null>(null);
  const generatedUsername = previewAutoUsername(ownerName, shops);
  const generatedShopId = formatShopId((shops[0]?.id ?? 0) + 1);

  const fetchConfig = useCallback(async () => {
    try {
      const r = await fetch("/api/admin/config", { credentials: "include" });
      if (r.ok) {
        const d = await r.json();
        setMaxShopsPerOwner(d.maxShopsPerOwner ?? 10);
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
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        console.error("[AdminShopsPage] GET /api/admin/shops failed", {
          status: res.status,
          data,
        });
        throw new Error(data?.error ?? "Failed to fetch shops");
      }
      const data = await res.json();
      setShops(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("[AdminShopsPage] fetchShops error", err);
      setError(err instanceof Error ? err.message : "Failed to load shops");
      setShops([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchShops();
    fetchConfig();
  }, [fetchShops, fetchConfig]);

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
    if (!name.trim() || !ownerName.trim()) return;
    if (!generatePasswordOnCreate) {
      if (!password.trim()) {
        setError("Enter a password or choose generate random password.");
        return;
      }
      if (password.length < 8) {
        setError("Password must be at least 8 characters.");
        return;
      }
    }
    const duplicate = shops.some((s) => s.name.trim().toLowerCase() === name.trim().toLowerCase());
    if (duplicate) {
      setError("A shop with this name already exists.");
      return;
    }
    setCreating(true);
    setError(null);
    const cleartextPassword = password;
    try {
      const res = await fetch("/api/admin/shops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: name.trim(),
          ownerName: ownerName.trim(),
          email: email.trim() || undefined,
          ...(generatePasswordOnCreate ? { generatePassword: true } : { password }),
          licenseDuration: licenseDuration || "YEAR_1",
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
      setEmail("");
      setPassword("");
      setGeneratePasswordOnCreate(false);
      setLicenseDuration("YEAR_1");
      fetchShops();
      setCreatedModal({
        shopId: data.id,
        shopCode: data.shopCode ?? formatShopId(data.id),
        shopName: data.name ?? name.trim(),
        username: data.username ?? generatedUsername,
        password: typeof data.plainPassword === "string" ? data.plainPassword : cleartextPassword,
        licenseKey: data.licenseKey ?? null,
      });
      setSuccess("Shop created.");
      setTimeout(() => setSuccess(null), 4000);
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

  const handleDeleteShop = async (shopId: number) => {
    if (!window.confirm("Are you sure you want to delete this shop?")) return;
    setDeletingShopId(shopId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/shops/${shopId}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to delete shop");
        return;
      }
      setShops((prev) => prev.filter((s) => s.id !== shopId));
      setSuccess(data.message ?? "Shop deleted permanently");
      void fetchShops();
      setTimeout(() => setSuccess(null), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete shop");
    } finally {
      setDeletingShopId(null);
    }
  };

  const resetShopPassword = async (shopId: number) => {
    const custom = window.prompt(
      "Enter a new password (min 8 characters), or leave blank to generate a random password:",
      ""
    );
    if (custom === null) return;
    setResettingFor(shopId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/shops/${shopId}/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ password: custom }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to reset password");
        return;
      }
      const newPlain = String(data.password ?? "");
      const uname = typeof data.username === "string" ? data.username : "";
      setShops((prev) =>
        prev.map((s) => {
          if (s.id !== shopId) return s;
          const patch: ShopCredential = {
            username: getShopOwnerCred(s)?.username ?? uname,
            plainPassword: newPlain,
          };
          return {
            ...s,
            owner: s.owner?.username ? { ...s.owner, plainPassword: newPlain } : s.owner,
            users:
              s.users.length > 0
                ? [{ ...s.users[0], ...patch }]
                : patch.username
                  ? [patch]
                  : s.users,
          };
        })
      );
      setShowPlain((p) => ({ ...p, [shopId]: true }));
      setSuccess("Password reset successfully.");
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset password");
    } finally {
      setResettingFor(null);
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
      {success && (
        <div className="rounded-lg px-4 py-3 bg-emerald-50 text-emerald-700 text-sm">
          {success}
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
              <label className="block text-sm font-medium text-slate-400 mb-1.5">Shop ID (auto-generated)</label>
              <input
                type="text"
                value={generatedShopId}
                readOnly
                className={`${inputBase} bg-slate-100 text-slate-600`}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1.5">Shop Name (required)</label>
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
              <label className="block text-sm font-medium text-slate-400 mb-1.5">Owner Name (required)</label>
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
              <label className="block text-sm font-medium text-slate-400 mb-1.5">Username (auto-generated)</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={generatedUsername}
                  readOnly
                  className={`${inputBase} bg-slate-100 text-slate-600`}
                />
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(generatedUsername)}
                  className="px-3 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 text-sm"
                >
                  Copy
                </button>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1.5">Email (optional)</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. owner@example.com"
                className={inputBase}
              />
            </div>
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-slate-600 mb-2">
                <input
                  type="checkbox"
                  checked={generatePasswordOnCreate}
                  onChange={(e) => {
                    setGeneratePasswordOnCreate(e.target.checked);
                    if (e.target.checked) setPassword("");
                  }}
                  className="rounded border-slate-300"
                />
                Generate random password (unique per shop)
              </label>
              <label className="block text-sm font-medium text-slate-400 mb-1.5">
                Password {!generatePasswordOnCreate ? "(required, min 8)" : "(optional — server generates if checked above)"}
              </label>
              <div className="flex gap-2">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={generatePasswordOnCreate ? "—" : "••••••••"}
                  disabled={generatePasswordOnCreate}
                  required={!generatePasswordOnCreate}
                  className={`${inputBase} ${generatePasswordOnCreate ? "bg-slate-100 text-slate-500" : ""}`}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  disabled={generatePasswordOnCreate}
                  className="px-3 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 text-sm disabled:opacity-50"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(password)}
                  disabled={generatePasswordOnCreate}
                  className="px-3 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 text-sm disabled:opacity-50"
                >
                  Copy
                </button>
              </div>
              {!generatePasswordOnCreate && password.length > 0 && password.length < 8 && (
                <p className="text-xs text-rose-600 mt-1">Password must be at least 8 characters.</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1.5">License Duration (required)</label>
              <select
                value={licenseDuration}
                onChange={(e) => setLicenseDuration(e.target.value)}
                className={inputBase}
              >
                <option value="MONTH_1">1 Month</option>
                <option value="MONTHS_3">3 Months</option>
                <option value="MONTHS_6">6 Months</option>
                <option value="YEAR_1">1 Year</option>
                <option value="YEARS_2">2 Years</option>
                <option value="LIFETIME">Lifetime</option>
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
              <th className="text-left px-4 py-3 font-medium text-slate-600">Shop ID</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Shop Name</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Owner</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Username</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Password</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Status</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Created Date</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Actions</th>
            </tr>
          </thead>
          <tbody>
            {shops.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  No shops yet. Create one above.
                </td>
              </tr>
            ) : (
              shops.map((shop) => (
                <tr key={shop.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                  {editingId === shop.id ? (
                    <>
                      <td className="px-4 py-2 font-mono text-xs text-slate-500">{formatShopId(shop.id)}</td>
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
                      <td className="px-4 py-2 text-slate-500">—</td>
                      <td className="px-4 py-2 text-slate-500">—</td>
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
                      {(() => {
                        const ownerCred = getShopOwnerCred(shop);
                        const plain = ownerCred?.plainPassword?.trim() ?? "";
                        const visible = showPlain[shop.id] === true;
                        return (
                          <>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">
                        {formatShopId(shop.id)}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">{shop.name}</td>
                      <td className="px-4 py-3 text-slate-600">{shop.ownerName ?? "—"}</td>
                      <td className="px-4 py-3 text-slate-600">
                        <div className="inline-flex items-center gap-2">
                          <span className="font-mono text-xs">{ownerCred?.username ?? "—"}</span>
                          {ownerCred?.username && (
                            <button
                              type="button"
                              onClick={() => navigator.clipboard.writeText(ownerCred.username)}
                              className="text-xs px-2 py-1 rounded border border-slate-200 hover:bg-slate-50"
                            >
                              Copy
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        <div className="inline-flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs">
                            {visible ? plain || "—" : plain ? "**" : "—"}
                          </span>
                          {plain ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setShowPlain((p) => ({ ...p, [shop.id]: !p[shop.id] }))}
                                className="text-xs px-2 py-1 rounded border border-slate-200 hover:bg-slate-50"
                              >
                                {visible ? "Hide" : "Show"}
                              </button>
                              <button
                                type="button"
                                onClick={() => navigator.clipboard.writeText(plain)}
                                className="text-xs px-2 py-1 rounded border border-slate-200 hover:bg-slate-50"
                              >
                                Copy
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => resetShopPassword(shop.id)}
                              disabled={resettingFor === shop.id}
                              className="text-xs px-2 py-1 rounded border border-indigo-200 text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
                            >
                              {resettingFor === shop.id ? "Resetting…" : "Reset Password"}
                            </button>
                          )}
                        </div>
                      </td>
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
                          type="button"
                          onClick={() => startEdit(shop)}
                          className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded font-medium mr-1"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteShop(shop.id)}
                          disabled={deletingShopId === shop.id}
                          className="px-3 py-1.5 rounded font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                        >
                          {deletingShopId === shop.id ? "Deleting…" : "Delete"}
                        </button>
                      </td>
                          </>
                        );
                      })()}
                    </>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {licenseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-lg max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-1">Shop created</h3>
            <p className="text-sm text-slate-600 mb-4">Share this license key with the shop. It must be activated before POS access.</p>
            <div className="mb-4 p-3 rounded-lg bg-slate-100 font-mono text-sm text-slate-800 break-all select-all">
              {licenseModal.licenseKey}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(licenseModal.licenseKey);
                  setSuccess("License key copied");
                  setTimeout(() => setSuccess(null), 2000);
                }}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700"
              >
                Copy License
              </button>
              <button
                type="button"
                disabled={regenerating}
                onClick={async () => {
                  setRegenerating(true);
                  setError(null);
                  try {
                    const res = await fetch(`/api/admin/shops/${licenseModal.shopId}/regenerate-license`, {
                      method: "POST",
                      credentials: "include",
                    });
                    const data = await res.json().catch(() => ({}));
                    if (res.ok && data.licenseKey) {
                      setLicenseModal((m) => m ? { ...m, licenseKey: data.licenseKey } : null);
                    } else {
                      setError(data.error ?? "Failed to regenerate");
                    }
                  } catch (err) {
                    setError(err instanceof Error ? err.message : "Failed to regenerate");
                  } finally {
                    setRegenerating(false);
                  }
                }}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-amber-600 text-amber-700 hover:bg-amber-50 disabled:opacity-50"
              >
                {regenerating ? "Regenerating…" : "Regenerate License"}
              </button>
              <button
                type="button"
                onClick={() => setLicenseModal(null)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {createdModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-lg max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-semibold text-slate-900">Shop Created Successfully</h3>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm space-y-1">
              <p><span className="text-slate-500">Shop:</span> {createdModal.shopName}</p>
              <p><span className="text-slate-500">Shop ID:</span> <span className="font-mono">{createdModal.shopCode}</span></p>
              <p><span className="text-slate-500">Username:</span> <span className="font-mono">{createdModal.username}</span></p>
              <p><span className="text-slate-500">Password:</span> <span className="font-mono">{createdModal.password}</span></p>
              {createdModal.licenseKey && (
                <p><span className="text-slate-500">License:</span> <span className="font-mono break-all">{createdModal.licenseKey}</span></p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  navigator.clipboard.writeText(
                    `Shop ID: ${createdModal.shopCode}\nUsername: ${createdModal.username}\nPassword: ${createdModal.password}`
                  )
                }
                className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700"
              >
                Copy All
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Print
              </button>
              <button
                type="button"
                onClick={() => router.push("/login")}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
              >
                Login now
              </button>
              <button
                type="button"
                onClick={() => setCreatedModal(null)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
