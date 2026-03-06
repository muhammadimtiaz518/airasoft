"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type Plan = { id: number; planName: string; shopLimit: number; price: number; duration: string };

export default function AdminSubscriptionsPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/plans", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setPlans(Array.isArray(data) ? data : []))
      .catch(() => setPlans([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[200px]">
        <span className="text-slate-500">Loading…</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold text-slate-900">Subscriptions</h2>
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        {plans.length === 0 ? (
          <p className="text-slate-600">No subscription plans configured.</p>
        ) : (
          <div className="space-y-3">
            {plans.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between py-3 border-b border-slate-100 last:border-0"
              >
                <span className="font-medium text-slate-800">{p.planName}</span>
                <span className="text-slate-600">
                  {p.shopLimit < 0 ? "Unlimited" : p.shopLimit} shops • {p.price} / {p.duration}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
      <Link href="/admin/shops" className="text-sm text-slate-600 hover:text-slate-900">
        ← Back to Shops
      </Link>
    </div>
  );
}
