"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type Campaign = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: string;
  prizeValue: number;
  fundPerSale: number;
  _count: { tokens: number; winners: number };
};

export default function LuckyDrawCampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/lucky-draw/campaigns", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then(setCampaigns)
      .catch(() => setCampaigns([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/marketing" className="text-sm text-slate-500 hover:text-slate-700">
            ← Marketing
          </Link>
          <h1 className="text-xl font-bold text-slate-900">Lucky Draw Campaigns</h1>
        </div>
        <Link
          href="/marketing/lucky-draw/create"
          className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
        >
          New Campaign
        </Link>
      </div>

      {loading ? (
        <div className="text-slate-500">Loading…</div>
      ) : campaigns.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-slate-600">
          No campaigns yet.{" "}
          <Link href="/marketing/lucky-draw/create" className="text-slate-900 underline">
            Create one
          </Link>
        </div>
      ) : (
        <div className="grid gap-4">
          {campaigns.map((c) => (
            <Link
              key={c.id}
              href={`/marketing/lucky-draw/${c.id}`}
              className="rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-300 transition-colors"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-medium text-slate-900">{c.name}</h3>
                  <p className="text-sm text-slate-500">
                    {new Date(c.startDate).toLocaleDateString()} – {new Date(c.endDate).toLocaleDateString()}
                  </p>
                  <span
                    className={`inline-block mt-2 px-2 py-0.5 text-xs rounded ${
                      c.status === "ACTIVE"
                        ? "bg-emerald-100 text-emerald-800"
                        : c.status === "ENDED"
                          ? "bg-slate-100 text-slate-600"
                          : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {c.status}
                  </span>
                </div>
                <div className="text-right text-sm">
                  <p>Tokens: {c._count.tokens}</p>
                  <p>Winners: {c._count.winners}</p>
                  <p className="font-medium">Prize: {c.prizeValue.toLocaleString()}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
