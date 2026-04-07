"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

type Shop = {
  id: number;
  shopName: string;
  owner: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  status: string;
  createdAt: string;
  username: string | null;
  plainPassword: string | null;
  _count: { users: number };
};

function formatDate(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleDateString("en-CA", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

export default function AdminShopViewPage() {
  const params = useParams();
  const id = params?.id as string;
  const [shop, setShop] = useState<Shop | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [busyReset, setBusyReset] = useState(false);

  useEffect(() => {
    if (!id) return;
    fetch(`/api/admin/shops/${id}`, { credentials: "include" })
      .then((r) => {
        if (!r.ok) throw new Error("Failed to load");
        return r.json();
      })
      .then(setShop)
      .catch(() => setError("Shop not found"))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[200px]">
        <span className="text-slate-500">Loading…</span>
      </div>
    );
  }

  if (error || !shop) {
    return (
      <div className="space-y-4">
        <p className="text-rose-600">{error ?? "Shop not found"}</p>
        <Link href="/admin/shops" className="text-sm text-slate-600 hover:text-slate-900">
          ← Back to Shops
        </Link>
      </div>
    );
  }

  const copyShopDetails = async () => {
    const text = `Shop: ${shop.shopName}\nOwner: ${shop.owner ?? "—"}\nUsername: ${shop.username ?? "—"}\nPassword: ${shop.plainPassword ?? "—"}\nStatus: ${shop.status}`;
    await navigator.clipboard.writeText(text);
  };

  const resetPassword = async () => {
    setBusyReset(true);
    try {
      const res = await fetch(`/api/admin/shops/${shop.id}/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to reset password");
        return;
      }
      setShop((prev) => (prev ? { ...prev, plainPassword: data.password ?? prev.plainPassword } : prev));
      setShowPassword(true);
    } finally {
      setBusyReset(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link href="/admin/shops" className="text-sm text-slate-500 hover:text-slate-700">
          ← Shops
        </Link>
        <Link
          href="/admin/shops"
          className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800"
        >
          Edit in List
        </Link>
      </div>

      <h2 className="text-xl font-semibold text-slate-900">{shop.shopName}</h2>

      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-slate-500 font-medium">Owner</p>
            <p className="text-slate-900">{shop.owner ?? "—"}</p>
          </div>
          <div>
            <p className="text-slate-500 font-medium">Status</p>
            <p>
              <span
                className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                  shop.status === "Active" ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"
                }`}
              >
                {shop.status}
              </span>
            </p>
          </div>
          <div>
            <p className="text-slate-500 font-medium">Phone</p>
            <p className="text-slate-900">{shop.phone ?? "—"}</p>
          </div>
          <div>
            <p className="text-slate-500 font-medium">Address</p>
            <p className="text-slate-900">{shop.address ?? "—"}</p>
          </div>
          <div>
            <p className="text-slate-500 font-medium">City</p>
            <p className="text-slate-900">{shop.city ?? "—"}</p>
          </div>
          <div>
            <p className="text-slate-500 font-medium">Users</p>
            <p className="text-slate-900">{shop._count?.users ?? 0}</p>
          </div>
          <div>
            <p className="text-slate-500 font-medium">Created</p>
            <p className="text-slate-900">{formatDate(shop.createdAt)}</p>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
        <h3 className="text-base font-semibold text-slate-900">Login Details</h3>
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-slate-500">Username</span>
          <div className="inline-flex items-center gap-2">
            <span className="font-mono text-xs text-slate-900">{shop.username ?? "—"}</span>
            {shop.username ? (
              <button
                type="button"
                onClick={() => navigator.clipboard.writeText(shop.username!)}
                className="px-2 py-1 text-xs rounded border border-slate-200 hover:bg-slate-50"
              >
                Copy
              </button>
            ) : null}
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="text-slate-500">Password</span>
          <div className="inline-flex items-center gap-2">
            <span className="font-mono text-xs text-slate-900">
              {showPassword ? shop.plainPassword || "—" : shop.plainPassword ? "**" : "—"}
            </span>
            {shop.plainPassword ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="px-2 py-1 text-xs rounded border border-slate-200 hover:bg-slate-50"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(shop.plainPassword!)}
                  className="px-2 py-1 text-xs rounded border border-slate-200 hover:bg-slate-50"
                >
                  Copy
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={resetPassword}
                disabled={busyReset}
                className="px-2 py-1 text-xs rounded border border-indigo-200 text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
              >
                {busyReset ? "Resetting..." : "Reset Password"}
              </button>
            )}
          </div>
        </div>
        <div>
          <button
            type="button"
            onClick={copyShopDetails}
            className="px-3 py-2 text-sm rounded-lg bg-slate-900 text-white hover:bg-slate-800"
          >
            Copy Shop Details
          </button>
        </div>
      </div>
    </div>
  );
}
