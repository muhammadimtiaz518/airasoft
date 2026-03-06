"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type DashboardData = {
  totalShops: number;
  activeShops: number;
  totalUsers: number;
  totalSales: number;
  totalSubscriptions: number;
  activeSubscriptions: number;
  systemHealth: { database: string; status: string; lastChecked: string };
  plans: { id: number; planName: string; shopLimit: number; price: number; duration: string }[];
};

function formatCurrency(n: number): string {
  return (n ?? 0).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/dashboard", { credentials: "include" })
      .then((r) => {
        if (r.status === 403) {
          setError("Admin access required");
          return null;
        }
        return r.ok ? r.json() : null;
      })
      .then(setData)
      .catch(() => setError("Failed to load"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[200px]">
        <span className="text-slate-500">Loading…</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6">
        <p className="text-rose-600">{error ?? "Failed to load dashboard"}</p>
        <Link href="/admin/shops" className="text-sm text-slate-600 hover:text-slate-900 mt-2 inline-block">
          → Go to Shops
        </Link>
      </div>
    );
  }

  const cardCls = "rounded-xl border border-slate-200 bg-white p-5 shadow-sm";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-slate-900">Global Dashboard</h2>
        <Link
          href="/admin/shops"
          className="text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          Manage Shops →
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={`${cardCls} border-l-4 border-l-slate-600`}>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Total Shops</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{data.totalShops}</p>
        </div>
        <div className={`${cardCls} border-l-4 border-l-emerald-500`}>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Active Shops</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{data.activeShops ?? data.totalShops}</p>
        </div>
        <div className={`${cardCls} border-l-4 border-l-blue-500`}>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Total Sales (Global)</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {formatCurrency(data.totalSales)} PKR
          </p>
        </div>
        <div className={`${cardCls} border-l-4 border-l-violet-500`}>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Subscriptions</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">
            {data.activeSubscriptions} / {data.totalSubscriptions} active
          </p>
        </div>
      </div>

      {data.systemHealth && (
        <div className={`${cardCls} border-l-4 border-l-emerald-500`}>
          <h3 className="font-medium text-slate-900 mb-2">System Health</h3>
          <div className="flex flex-wrap gap-4 text-sm">
            <span className="text-slate-600">
              Database: <span className="font-medium text-emerald-600">{data.systemHealth.database}</span>
            </span>
            <span className="text-slate-600">
              Status: <span className="font-medium text-emerald-600">{data.systemHealth.status}</span>
            </span>
            <span className="text-slate-500 text-xs">
              Last checked: {data.systemHealth.lastChecked ? new Date(data.systemHealth.lastChecked).toLocaleString() : "—"}
            </span>
          </div>
        </div>
      )}

      {data.plans && data.plans.length > 0 && (
        <div className={cardCls}>
          <h3 className="font-medium text-slate-900 mb-3">Subscription Plans</h3>
          <div className="flex flex-wrap gap-4">
            {data.plans.map((p) => (
              <div
                key={p.id}
                className="px-4 py-2 rounded-lg bg-slate-50 border border-slate-200"
              >
                <span className="font-medium text-slate-800">{p.planName}</span>
                <span className="text-slate-500 ml-2">
                  — {p.shopLimit < 0 ? "Unlimited" : p.shopLimit} shops
                </span>
                <span className="text-slate-600 ml-2">
                  {formatCurrency(p.price)} / {p.duration}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-4">
        <Link
          href="/admin/shops"
          className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
        >
          Manage Shops
        </Link>
      </div>
    </div>
  );
}
