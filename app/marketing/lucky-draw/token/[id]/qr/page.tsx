"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import QRCode from "qrcode";

type Token = {
  id: string;
  tokenNumber: string;
  status: string;
  campaign: { name: string; endDate: string };
};

export default function TokenQRPage({ params }: { params: Promise<{ id: string }> }) {
  const [token, setToken] = useState<Token | null>(null);
  const [loading, setLoading] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    params.then((p) => {
      fetch(`/api/lucky-draw/tokens/${p.id}`, { credentials: "include" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (!cancelled) setToken(d); })
        .catch(() => { if (!cancelled) setToken(null); })
        .finally(() => { if (!cancelled) setLoading(false); });
    });
    return () => { cancelled = true; };
  }, [params]);

  useEffect(() => {
    if (!token || !canvasRef.current) return;
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/marketing/lucky-draw/verify?token=${encodeURIComponent(token.tokenNumber)}`;
    QRCode.toCanvas(canvasRef.current, url, { width: 200, margin: 2 }).catch(() => {});
  }, [token]);

  if (loading) return <div className="p-8 text-slate-500">Loading…</div>;
  if (!token) return <div className="p-8 text-rose-600">Token not found</div>;

  return (
    <div className="max-w-md mx-auto p-8 space-y-6">
      <Link href="/marketing/lucky-draw/tokens" className="text-sm text-slate-500">← Tokens</Link>
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h2 className="text-lg font-semibold text-slate-900 mb-2">Lucky Draw Token</h2>
        <p className="text-2xl font-bold font-mono mb-4">{token.tokenNumber}</p>
        <div className="flex justify-center mb-4"><canvas ref={canvasRef} /></div>
        <p className="text-sm text-slate-600">Scan to verify participation</p>
        <div className="mt-6 pt-6 border-t text-left text-sm space-y-1">
          <p>Campaign: {token.campaign.name}</p>
          <p>Draw date: {new Date(token.campaign.endDate).toLocaleDateString()}</p>
          <p>Status: <span className={token.status === "ACTIVE" ? "text-emerald-600" : "text-slate-600"}>{token.status}</span></p>
        </div>
      </div>
    </div>
  );
}
