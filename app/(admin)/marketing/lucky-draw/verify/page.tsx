"use client";

import React, { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";

export default function TokenVerifyPage() {
  const searchParams = useSearchParams();
  const tokenParam = searchParams?.get("token") ?? "";
  const [data, setData] = useState<{
    tokenNumber: string;
    campaignName: string;
    drawDate: string;
    status: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!tokenParam) {
      setError("Token required");
      setLoading(false);
      return;
    }
    fetch(`/api/lucky-draw/verify?token=${encodeURIComponent(tokenParam)}`)
      .then(async (r) => {
        const d = r.ok ? await r.json() : null;
        if (!r.ok) setError("Token not found");
        return d;
      })
      .then(setData)
      .catch(() => {
        setError("Failed to verify");
      })
      .finally(() => setLoading(false));
  }, [tokenParam]);

  if (loading) return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading…</div>;
  if (error || !data) return <div className="min-h-screen flex items-center justify-center p-6 text-rose-600">{error ?? "Invalid token"}</div>;

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
      <div className="max-w-sm w-full rounded-xl border border-slate-200 bg-white p-8 shadow-sm text-center">
        <h1 className="text-xl font-bold text-slate-900 mb-2">Lucky Draw Token</h1>
        <p className="text-2xl font-mono font-bold text-slate-800 mb-4">{data.tokenNumber}</p>
        <p className="text-slate-600 mb-1">Campaign: {data.campaignName}</p>
        <p className="text-slate-600 mb-4">Draw date: {new Date(data.drawDate).toLocaleDateString()}</p>
        <p className={`text-sm font-medium ${data.status === "ACTIVE" ? "text-emerald-600" : data.status === "WON" ? "text-amber-600" : "text-slate-600"}`}>
          Participation status: {data.status}
        </p>
      </div>
    </div>
  );
}
