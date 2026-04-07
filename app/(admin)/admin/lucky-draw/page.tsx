"use client";

import Link from "next/link";

export default function AdminLuckyDrawPage() {
  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold text-slate-900">Lucky Draw Control</h2>
      <p className="text-slate-600">
        Manage Lucky Draw campaigns. Select a shop first, then configure campaigns.
      </p>
      <div className="flex gap-3">
        <Link
          href="/marketing/lucky-draw"
          className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800"
        >
          Campaigns
        </Link>
        <Link
          href="/marketing/lucky-draw/create"
          className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
        >
          Create Campaign
        </Link>
        <Link
          href="/marketing/lucky-draw/draw"
          className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
        >
          Draw Event
        </Link>
      </div>
    </div>
  );
}
