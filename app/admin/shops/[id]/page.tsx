"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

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

      <h2 className="text-xl font-semibold text-slate-900">{shop.name}</h2>

      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-slate-500 font-medium">Owner</p>
            <p className="text-slate-900">{shop.ownerName ?? "—"}</p>
          </div>
          <div>
            <p className="text-slate-500 font-medium">Plan</p>
            <p className="text-slate-900">{shop.planName ?? "—"}</p>
          </div>
          <div>
            <p className="text-slate-500 font-medium">Status</p>
            <p>
              <span
                className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                  shop.isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"
                }`}
              >
                {shop.isActive ? "Active" : "Inactive"}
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
    </div>
  );
}
