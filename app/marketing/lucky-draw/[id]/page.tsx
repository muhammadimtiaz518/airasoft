"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

type Campaign = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: string;
  prizeValue: number;
  _count: { tokens: number; winners: number };
  prizes: { name: string; value: number; quantity: number }[];
};

export default function CampaignDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    fetch("/api/lucky-draw/campaigns", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((list: Campaign[]) => list.find((c) => c.id === id) ?? null)
      .then(setCampaign)
      .catch(() => setCampaign(null))
      .finally(() => setLoading(false));
  }, [id]);

  const activate = async () => {
    const res = await fetch(`/api/lucky-draw/campaigns/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status: "ACTIVE" }),
    });
    if (res.ok) setCampaign((c) => (c ? { ...c, status: "ACTIVE" } : c));
  };

  const endCampaign = async () => {
    const res = await fetch(`/api/lucky-draw/campaigns/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ status: "ENDED" }),
    });
    if (res.ok) setCampaign((c) => (c ? { ...c, status: "ENDED" } : c));
  };

  if (loading) return <div className="text-slate-500">Loading…</div>;
  if (!campaign) return <div className="text-rose-600">Campaign not found</div>;

  const nav = [
    { href: `/marketing/lucky-draw/tokens?campaignId=${id}`, label: "Tokens" },
    { href: `/marketing/lucky-draw/prizes?campaignId=${id}`, label: "Prizes" },
    { href: `/marketing/lucky-draw/draw?campaignId=${id}`, label: "Draw Event" },
    { href: `/marketing/lucky-draw/live?campaignId=${id}`, label: "Live TV" },
    { href: `/marketing/lucky-draw/winners?campaignId=${id}`, label: "Winners" },
    { href: `/marketing/lucky-draw/analytics?campaignId=${id}`, label: "Analytics" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/marketing/lucky-draw" className="text-sm text-slate-500 hover:text-slate-700">← Campaigns</Link>
        <div className="flex items-center justify-between mt-2">
          <h1 className="text-xl font-bold text-slate-900">{campaign.name}</h1>
          <div className="flex gap-2">
            {campaign.status === "DRAFT" && (
              <button type="button" onClick={activate} className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium">Activate</button>
            )}
            {campaign.status === "ACTIVE" && (
              <button type="button" onClick={endCampaign} className="px-4 py-2 rounded-lg bg-slate-600 text-white text-sm font-medium">End Campaign</button>
            )}
          </div>
        </div>
        <span className={`inline-block mt-2 px-2 py-0.5 text-xs rounded ${campaign.status === "ACTIVE" ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>{campaign.status}</span>
      </div>
      <nav className="flex flex-wrap gap-2">
        {nav.map((n) => (
          <Link key={n.href} href={n.href} className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 text-sm font-medium hover:bg-slate-200">{n.label}</Link>
        ))}
      </nav>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Tokens</p>
          <p className="text-2xl font-bold">{campaign._count.tokens}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Winners</p>
          <p className="text-2xl font-bold">{campaign._count.winners}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Prize Value</p>
          <p className="text-2xl font-bold">{campaign.prizeValue.toLocaleString()} PKR</p>
        </div>
      </div>
    </div>
  );
}
