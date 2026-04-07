"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

type Analytics = {
  totalSales: number;
  luckyFundCollected: number;
  tokensGenerated: number;
  participants: number;
  prizeValue: number;
  fundPerSale: number;
  winnersCount: number;
};

export default function AnalyticsPage() {
  const searchParams = useSearchParams();
  const campaignId = searchParams?.get("campaignId") ?? "";
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!campaignId) {
      setLoading(false);
      return;
    }
    fetch(`/api/lucky-draw/analytics?campaignId=${campaignId}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [campaignId]);

  if (!campaignId) {
    return (
      <div className="space-y-6">
        <Link href="/marketing/lucky-draw" className="text-sm text-slate-500 hover:text-slate-700">← Campaigns</Link>
        <p className="text-rose-600">Select a campaign first</p>
      </div>
    );
  }

  const progress = data && data.prizeValue > 0
    ? Math.min(100, (data.luckyFundCollected / data.prizeValue) * 100)
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/marketing/lucky-draw/${campaignId}`} className="text-sm text-slate-500 hover:text-slate-700">
          ← Campaign
        </Link>
        <h1 className="text-xl font-bold text-slate-900">Analytics</h1>
      </div>

      {loading ? (
        <div className="text-slate-500">Loading…</div>
      ) : data ? (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-sm text-slate-500">Total Sales</p>
              <p className="text-2xl font-bold text-slate-900">{data.totalSales.toLocaleString()} PKR</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-sm text-slate-500">Lucky Fund Collected</p>
              <p className="text-2xl font-bold text-slate-900">{data.luckyFundCollected.toLocaleString()} PKR</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-sm text-slate-500">Tokens Generated</p>
              <p className="text-2xl font-bold text-slate-900">{data.tokensGenerated}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-sm text-slate-500">Participants</p>
              <p className="text-2xl font-bold text-slate-900">{data.participants}</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="font-medium text-slate-900 mb-2">Collected Fund vs Prize Value</h3>
            <div className="h-8 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-sm text-slate-500 mt-2">
              {data.luckyFundCollected.toLocaleString()} / {data.prizeValue.toLocaleString()} PKR ({progress.toFixed(1)}%)
            </p>
          </div>
        </div>
      ) : (
        <div className="text-slate-500">Failed to load analytics</div>
      )}
    </div>
  );
}
