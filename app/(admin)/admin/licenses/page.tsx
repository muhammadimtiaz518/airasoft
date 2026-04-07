"use client";

import React, { useState, useEffect, useCallback } from "react";

type LicenseRow = {
  id: number;
  licenseKey: string;
  shopId: number | null;
  deviceId: string | null;
  activationDate: string | null;
  expiryDate: string | null;
  status: string;
  renewedAt: string | null;
  createdAt: string;
  shop: { id: number; name: string } | null;
};

type Shop = { id: number; name: string };

const DURATION_OPTIONS = [
  { value: "MONTH_1", label: "1 Month" },
  { value: "MONTHS_3", label: "3 Months" },
  { value: "MONTHS_6", label: "6 Months" },
  { value: "YEAR_1", label: "1 Year" },
  { value: "YEARS_2", label: "2 Years" },
  { value: "LIFETIME", label: "Lifetime" },
];

const inputBase =
  "w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-200";

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleDateString("en-CA", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return String(dateStr);
  }
}

export default function AdminLicensesPage() {
  const [licenses, setLicenses] = useState<LicenseRow[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showGenerate, setShowGenerate] = useState(false);
  const [genShopId, setGenShopId] = useState("");
  const [genDuration, setGenDuration] = useState("YEAR_1");
  const [generating, setGenerating] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);

  const [extendModal, setExtendModal] = useState<{ id: number; key: string } | null>(null);
  const [extendDays, setExtendDays] = useState("");
  const [extending, setExtending] = useState(false);

  const [renewModal, setRenewModal] = useState<{ id: number; key: string; shopName?: string } | null>(null);
  const [renewDuration, setRenewDuration] = useState("YEAR_1");
  const [renewing, setRenewing] = useState(false);
  const [renewSuccess, setRenewSuccess] = useState<{ message: string; newExpiry: string | null } | null>(null);
  const [quickExtendId, setQuickExtendId] = useState<number | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [licRes, shopsRes] = await Promise.all([
        fetch("/api/admin/licenses", { credentials: "include" }),
        fetch("/api/admin/shops", { credentials: "include" }),
      ]);
      if (licRes.status === 403) {
        setError("Admin access required");
        setLicenses([]);
        return;
      }
      if (!licRes.ok) throw new Error("Failed to fetch licenses");
      if (!shopsRes.ok) throw new Error("Failed to fetch shops");
      const licData = await licRes.json();
      const shopsData = await shopsRes.json();
      setLicenses(Array.isArray(licData) ? licData : []);
      setShops(Array.isArray(shopsData) ? shopsData : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
      setLicenses([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setError(null);
    setNewKey(null);
    try {
      const res = await fetch("/api/admin/licenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          shopId: genShopId ? Number(genShopId) : undefined,
          durationType: genDuration || "YEAR_1",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to generate");
        return;
      }
      setNewKey(data.licenseKey ?? null);
      setGenShopId("");
      setGenDuration("YEAR_1");
      fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate");
    } finally {
      setGenerating(false);
    }
  };

  const handleExtend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extendModal || !extendDays) return;
    setExtending(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/licenses/${extendModal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ addDays: parseInt(extendDays, 10) }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Failed to extend");
        return;
      }
      const data = await res.json().catch(() => ({}));
      setRenewSuccess({
        message: "License successfully renewed.",
        newExpiry: data.expiryDate ? formatDate(data.expiryDate) : "Lifetime",
      });
      setTimeout(() => setRenewSuccess(null), 5000);
      setExtendModal(null);
      setExtendDays("");
      fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to extend");
    } finally {
      setExtending(false);
    }
  };

  const handleRenew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewModal) return;
    setRenewing(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/licenses/${renewModal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ durationType: renewDuration }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Failed to renew");
        return;
      }
      const data = await res.json().catch(() => ({}));
      setRenewSuccess({
        message: "License successfully renewed.",
        newExpiry: data.expiryDate ? formatDate(data.expiryDate) : "Lifetime",
      });
      setTimeout(() => setRenewSuccess(null), 5000);
      setRenewModal(null);
      setRenewDuration("YEAR_1");
      fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to renew");
    } finally {
      setRenewing(false);
    }
  };

  const handleQuickExtend = async (id: number) => {
    setQuickExtendId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/licenses/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ addDays: 30 }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Failed to extend");
        return;
      }
      const data = await res.json().catch(() => ({}));
      setRenewSuccess({
        message: "License successfully renewed.",
        newExpiry: data.expiryDate ? formatDate(data.expiryDate) : "Lifetime",
      });
      setTimeout(() => setRenewSuccess(null), 5000);
      fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to extend");
    } finally {
      setQuickExtendId(null);
    }
  };

  const handleDisable = async (id: number) => {
    try {
      const res = await fetch(`/api/admin/licenses/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: "BLOCKED" }),
      });
      if (res.ok) fetchData();
      else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Failed to update");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    }
  };

  const handleAssignShop = async (id: number, shopId: string) => {
    if (!shopId) return;
    try {
      const res = await fetch(`/api/admin/licenses/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ shopId: Number(shopId) }),
      });
      if (res.ok) fetchData();
      else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Failed to assign");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[200px]">
        <span className="text-slate-500">Loading licenses…</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-semibold text-slate-900">License Keys</h2>
        <button
          onClick={() => setShowGenerate(!showGenerate)}
          className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800"
        >
          {showGenerate ? "Cancel" : "+ Generate License"}
        </button>
      </div>

      {error && (
        <div className="rounded-lg px-4 py-3 bg-rose-50 text-rose-700 text-sm">{error}</div>
      )}

      {newKey && (
        <div className="rounded-lg px-4 py-3 bg-emerald-50 text-emerald-800 text-sm flex items-center justify-between">
          <span>Generated key: <strong className="font-mono">{newKey}</strong></span>
          <button
            onClick={() => {
              navigator.clipboard.writeText(newKey);
              setNewKey(null);
            }}
            className="text-emerald-600 hover:underline"
          >
            Copy &amp; dismiss
          </button>
        </div>
      )}

      {renewSuccess && (
        <div className="rounded-lg px-4 py-3 bg-emerald-50 text-emerald-800 text-sm flex items-center justify-between">
          <span>{renewSuccess.message} {renewSuccess.newExpiry && <>New expiry: <strong>{renewSuccess.newExpiry}</strong></>}</span>
          <button onClick={() => setRenewSuccess(null)} className="text-emerald-600 hover:underline">Dismiss</button>
        </div>
      )}

      {showGenerate && (
        <form
          onSubmit={handleGenerate}
          className="p-6 rounded-xl border border-slate-200 bg-slate-50 space-y-4"
        >
          <h3 className="text-lg font-medium text-slate-900">Generate License Key</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">License Duration (required)</label>
              <select
                value={genDuration}
                onChange={(e) => setGenDuration(e.target.value)}
                className={inputBase}
              >
                {DURATION_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Assign to shop (optional)</label>
              <select
                value={genShopId}
                onChange={(e) => setGenShopId(e.target.value)}
                className={inputBase}
              >
                <option value="">—</option>
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={generating}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {generating ? "Generating…" : "Generate"}
            </button>
            <button
              type="button"
              onClick={() => setShowGenerate(false)}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-600"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-slate-600">License Key</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Shop</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Activated</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Expiry</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Status</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Actions</th>
            </tr>
          </thead>
          <tbody>
            {licenses.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No licenses yet. Create a shop to auto-generate one, or generate above.
                </td>
              </tr>
            ) : (
              licenses.map((lic) => (
                <tr key={lic.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                  <td className="px-4 py-3 font-mono text-slate-900">{lic.licenseKey}</td>
                  <td className="px-4 py-3">
                    {lic.shopId ? (
                      lic.shop?.name ?? `Shop #${lic.shopId}`
                    ) : (
                      <select
                        className={inputBase + " max-w-[140px]"}
                        value=""
                        onChange={(e) => handleAssignShop(lic.id, e.target.value)}
                      >
                        <option value="">Assign shop…</option>
                        {shops.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(lic.activationDate)}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {lic.expiryDate ? formatDate(lic.expiryDate) : "Lifetime"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                        lic.status === "ACTIVE"
                          ? "bg-emerald-100 text-emerald-700"
                          : lic.status === "EXPIRING"
                            ? "bg-amber-100 text-amber-700"
                            : lic.status === "BLOCKED"
                              ? "bg-rose-100 text-rose-700"
                              : lic.status === "EXPIRED"
                                ? "bg-amber-100 text-amber-700"
                                : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {lic.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleQuickExtend(lic.id)}
                      disabled={quickExtendId === lic.id || lic.status === "BLOCKED"}
                      className="px-2 py-1 text-emerald-600 hover:bg-emerald-50 rounded font-medium mr-1"
                      title="Extend by 30 days"
                    >
                      {quickExtendId === lic.id ? "…" : "+1 Month"}
                    </button>
                    <button
                      onClick={() => setRenewModal({ id: lic.id, key: lic.licenseKey, shopName: lic.shop?.name })}
                      disabled={lic.status === "BLOCKED"}
                      className="px-2 py-1 text-slate-600 hover:bg-slate-100 rounded font-medium mr-1"
                    >
                      Renew License
                    </button>
                    <button
                      onClick={() => setExtendModal({ id: lic.id, key: lic.licenseKey })}
                      className="px-2 py-1 text-slate-600 hover:bg-slate-100 rounded font-medium mr-1"
                    >
                      Extend
                    </button>
                    {lic.status !== "BLOCKED" && (
                      <button
                        onClick={() => handleDisable(lic.id)}
                        className="px-2 py-1 text-rose-600 hover:bg-rose-50 rounded font-medium"
                      >
                        Disable
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {renewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-lg max-w-sm w-full p-6">
            <h3 className="text-lg font-medium text-slate-900 mb-2">Renew License</h3>
            <p className="text-sm text-slate-600 mb-1 font-mono">{renewModal.key}</p>
            {renewModal.shopName && <p className="text-sm text-slate-500 mb-4">Shop: {renewModal.shopName}</p>}
            <form onSubmit={handleRenew} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Duration</label>
                <select
                  value={renewDuration}
                  onChange={(e) => setRenewDuration(e.target.value)}
                  className={inputBase}
                >
                  {DURATION_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={renewing}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {renewing ? "Renewing…" : "Confirm renewal"}
                </button>
                <button
                  type="button"
                  onClick={() => setRenewModal(null)}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {extendModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-lg max-w-sm w-full p-6">
            <h3 className="text-lg font-medium text-slate-900 mb-2">Extend License</h3>
            <p className="text-sm text-slate-600 mb-4 font-mono">{extendModal.key}</p>
            <form onSubmit={handleExtend} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-1">Add days</label>
                <input
                  type="number"
                  min={1}
                  value={extendDays}
                  onChange={(e) => setExtendDays(e.target.value)}
                  className={inputBase}
                  placeholder="e.g. 30"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={extending || !extendDays}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {extending ? "Extending…" : "Extend"}
                </button>
                <button
                  type="button"
                  onClick={() => setExtendModal(null)}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-600"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
