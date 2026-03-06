"use client";

import React from "react";
import Link from "next/link";

export default function MarketingPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-slate-900">Marketing</h1>
      <div className="grid gap-4 md:grid-cols-2">
        <Link
          href="/marketing/lucky-draw"
          className="rounded-xl border border-slate-200 bg-white p-6 hover:border-slate-300 transition-colors"
        >
          <h2 className="font-medium text-slate-900">Lucky Draw</h2>
          <p className="text-sm text-slate-600 mt-1">
            Run promotional lucky draw campaigns.
          </p>
        </Link>
      </div>
    </div>
  );
}
