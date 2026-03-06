"use client";

import React, { useState, useEffect, useCallback } from "react";

type Plan = {
  id: number;
  name: string;
  price: number;
  staffLimit: number;
  aiEnabled: boolean;
  luckyDraw: boolean;
  cloudBackup: boolean;
  isActive: boolean;
  createdAt: string;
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

export default function AdminPlansPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [staffLimit, setStaffLimit] = useState("");
  const [aiEnabled, setAiEnabled] = useState(false);
  const [luckyDraw, setLuckyDraw] = useState(false);
  const [cloudBackup, setCloudBackup] = useState(false);
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editStaffLimit, setEditStaffLimit] = useState("");
  const [editAiEnabled, setEditAiEnabled] = useState(false);
  const [editLuckyDraw, setEditLuckyDraw] = useState(false);
  const [editCloudBackup, setEditCloudBackup] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchPlans = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/plans", { credentials: "include" });
      if (res.status === 403) {
        setError("Admin access required");
        setPlans([]);
        return;
      }
      if (!res.ok) throw new Error("Failed to fetch plans");
      const data = await res.json();
      setPlans(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load plans");
      setPlans([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: name.trim(),
          price: parseFloat(price) || 0,
          staffLimit: staffLimit === "" || staffLimit === "unlimited" ? -1 : Math.max(1, parseInt(staffLimit, 10) || 1),
          aiEnabled,
          luckyDraw,
          cloudBackup,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to create plan");
        return;
      }
      setShowCreate(false);
      setName("");
      setPrice("");
      setStaffLimit("");
      setAiEnabled(false);
      setLuckyDraw(false);
      setCloudBackup(false);
      fetchPlans();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create plan");
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (plan: Plan) => {
    setEditingId(plan.id);
    setEditName(plan.name);
    setEditPrice(String(plan.price));
    setEditStaffLimit(plan.staffLimit < 0 ? "unlimited" : String(plan.staffLimit));
    setEditAiEnabled(plan.aiEnabled);
    setEditLuckyDraw(plan.luckyDraw);
    setEditCloudBackup(plan.cloudBackup);
  };

  const cancelEdit = () => setEditingId(null);

  const handleSave = async () => {
    if (editingId == null) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/plans/${editingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: editName.trim(),
          price: parseFloat(editPrice) || 0,
          staffLimit: editStaffLimit === "unlimited" || editStaffLimit === "" ? -1 : Math.max(1, parseInt(editStaffLimit, 10) || 1),
          aiEnabled: editAiEnabled,
          luckyDraw: editLuckyDraw,
          cloudBackup: editCloudBackup,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to update plan");
        return;
      }
      setEditingId(null);
      fetchPlans();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update plan");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleDisable = async (plan: Plan) => {
    try {
      const res = await fetch(`/api/admin/plans/${plan.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ isActive: !plan.isActive }),
      });
      if (res.ok) fetchPlans();
      else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Failed to update plan");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update plan");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[200px]">
        <span className="text-slate-500">Loading plans…</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-semibold text-slate-900">Subscription Plans</h2>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors"
        >
          {showCreate ? "Cancel" : "+ Create Plan"}
        </button>
      </div>

      {error && (
        <div className="rounded-lg px-4 py-3 bg-rose-50 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="p-6 rounded-xl border border-slate-200 bg-slate-50 space-y-4"
        >
          <h3 className="text-lg font-medium text-slate-900">Create Plan</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1.5">Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Pro Plan"
                required
                className={inputBase}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1.5">Price</label>
              <input
                type="number"
                min={0}
                step={0.01}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0"
                className={inputBase}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1.5">Staff limit</label>
              <input
                type="text"
                value={staffLimit}
                onChange={(e) => setStaffLimit(e.target.value)}
                placeholder="1 or -1 for unlimited"
                className={inputBase}
              />
            </div>
            <div className="md:col-span-2 flex flex-wrap gap-4 items-center">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={aiEnabled}
                  onChange={(e) => setAiEnabled(e.target.checked)}
                  className="rounded"
                />
                <span className="text-sm">AI enabled</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={luckyDraw}
                  onChange={(e) => setLuckyDraw(e.target.checked)}
                  className="rounded"
                />
                <span className="text-sm">Lucky Draw</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={cloudBackup}
                  onChange={(e) => setCloudBackup(e.target.checked)}
                  className="rounded"
                />
                <span className="text-sm">Cloud backup</span>
              </label>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {creating ? "Creating…" : "Create Plan"}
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

      <div className="rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Name</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Price</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Staff limit</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">AI</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Lucky Draw</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Cloud</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Status</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Created</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Actions</th>
            </tr>
          </thead>
          <tbody>
            {plans.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                  No plans yet. Create one or run db:seed-plan-features for defaults.
                </td>
              </tr>
            ) : (
              plans.map((plan) => (
                <tr key={plan.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                  {editingId === plan.id ? (
                    <>
                      <td className="px-4 py-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className="px-4 py-2">
                        <input
                          type="number"
                          min={0}
                          step={0.01}
                          value={editPrice}
                          onChange={(e) => setEditPrice(e.target.value)}
                          className={inputBase}
                        />
                      </td>
                      <td className="px-4 py-2">
                        <input
                          type="text"
                          value={editStaffLimit}
                          onChange={(e) => setEditStaffLimit(e.target.value)}
                          placeholder="-1 = unlimited"
                          className={inputBase}
                        />
                      </td>
                      <td className="px-4 py-2">
                        <input
                          type="checkbox"
                          checked={editAiEnabled}
                          onChange={(e) => setEditAiEnabled(e.target.checked)}
                          className="rounded"
                        />
                      </td>
                      <td className="px-4 py-2">
                        <input
                          type="checkbox"
                          checked={editLuckyDraw}
                          onChange={(e) => setEditLuckyDraw(e.target.checked)}
                          className="rounded"
                        />
                      </td>
                      <td className="px-4 py-2">
                        <input
                          type="checkbox"
                          checked={editCloudBackup}
                          onChange={(e) => setEditCloudBackup(e.target.checked)}
                          className="rounded"
                        />
                      </td>
                      <td className="px-4 py-2 text-slate-500">{plan.isActive ? "Active" : "Disabled"}</td>
                      <td className="px-4 py-2 text-slate-500">{formatDate(plan.createdAt)}</td>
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
                          className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded font-medium ml-1"
                        >
                          Cancel
                        </button>
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="px-4 py-3 font-medium text-slate-900">{plan.name}</td>
                      <td className="px-4 py-3 text-slate-600">{plan.price === 0 ? "Free" : `$${plan.price}`}</td>
                      <td className="px-4 py-3 text-slate-600">{plan.staffLimit < 0 ? "Unlimited" : plan.staffLimit}</td>
                      <td className="px-4 py-3">{plan.aiEnabled ? "✓" : "—"}</td>
                      <td className="px-4 py-3">{plan.luckyDraw ? "✓" : "—"}</td>
                      <td className="px-4 py-3">{plan.cloudBackup ? "✓" : "—"}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                            plan.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {plan.isActive ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(plan.createdAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => startEdit(plan)}
                          className="px-3 py-1.5 text-slate-600 hover:bg-slate-100 rounded font-medium mr-1"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleToggleDisable(plan)}
                          className={`px-3 py-1.5 rounded font-medium ${
                            plan.isActive ? "text-amber-600 hover:bg-amber-50" : "text-emerald-600 hover:bg-emerald-50"
                          }`}
                        >
                          {plan.isActive ? "Disable" : "Enable"}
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
