"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import confetti from "canvas-confetti";

type Campaign = { id: string; name: string; endDate: string; drawType?: string; prizeValue?: number };
type Prize = { id: string; name: string; value: number };
type Token = { tokenNumber: string; status: string };
type Winner = { tokenNumber: string; customerName: string; customerPhone: string; prizeName: string };

export default function LiveTVPage() {
  const searchParams = useSearchParams();
  const campaignId = searchParams?.get("campaignId") ?? "";
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [prizes, setPrizes] = useState<Prize[]>([]);
  const [tokens, setTokens] = useState<Token[]>([]);
  const [winners, setWinners] = useState<Winner[]>([]);
  const [selectedPrize, setSelectedPrize] = useState("");
  const [loading, setLoading] = useState(true);
  const [drawing, setDrawing] = useState(false);
  const [lastWinner, setLastWinner] = useState<Winner | null>(null);

  const fireConfetti = useCallback(() => {
    const duration = 3000;
    const end = Date.now() + duration;
    const colors = ["#f59e0b", "#10b981", "#ef4444", "#3b82f6", "#ec4899"];
    const frame = () => {
      confetti({ particleCount: 5, spread: 100, origin: { y: 0.5 }, colors });
      if (Date.now() < end) requestAnimationFrame(frame);
    };
    frame();
  }, []);

  const refresh = useCallback((): Promise<void> => {
    if (!campaignId) return Promise.resolve();
    return Promise.all([
      fetch("/api/lucky-draw/campaigns", { credentials: "include" }).then((r) =>
        r.ok ? r.json() : []
      ),
      fetch(`/api/lucky-draw/prizes?campaignId=${campaignId}`, {
        credentials: "include",
      }).then((r) => (r.ok ? r.json() : [])),
      fetch(`/api/lucky-draw/tokens?campaignId=${campaignId}`, {
        credentials: "include",
      }).then((r) => (r.ok ? r.json() : [])),
      fetch(`/api/lucky-draw/winners?campaignId=${campaignId}`, {
        credentials: "include",
      }).then((r) => (r.ok ? r.json() : [])),
    ]).then(([campaigns, p, t, w]) => {
      const c = (campaigns as Campaign[]).find((x) => x.id === campaignId) ?? null;
      setCampaign(c);
      setPrizes(p);
      setTokens(t);
      setWinners(w ?? []);
    });
  }, [campaignId]);

  useEffect(() => {
    if (!campaignId) {
      setLoading(false);
      return;
    }
    refresh().finally(() => setLoading(false));
  }, [campaignId, refresh]);

  const winnerSet = new Set(winners.map((w) => w.tokenNumber));
  const eligibleCount = tokens.filter(
    (t) => t.status === "ACTIVE" && !winnerSet.has(t.tokenNumber)
  ).length;

  const runDraw = async () => {
    if (!selectedPrize || !campaignId) return;
    setDrawing(true);
    setLastWinner(null);
    try {
      const res = await fetch("/api/lucky-draw/draw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ campaignId, prizeName: selectedPrize }),
      });
      if (res.ok) {
        const d = await res.json();
        setLastWinner(d.winner);
        fireConfetti();
        refresh();
      } else {
        const d = await res.json().catch(() => ({}));
        alert((d as { error?: string }).error ?? "Draw failed");
      }
    } finally {
      setDrawing(false);
    }
  };

  if (!campaignId) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <Link href="/marketing/lucky-draw" className="text-cyan-400">
          ← Select campaign
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white overflow-hidden">
      {/* Hide sidebar - fullscreen */}
      <div className="fixed inset-0 flex flex-col items-center justify-center p-8">
        {loading ? (
          <p className="text-4xl text-cyan-400 animate-pulse">Loading…</p>
        ) : (
          <>
            <h1
              className="text-5xl md:text-7xl font-black mb-2 text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-amber-400 to-rose-400"
              style={{ textShadow: "0 0 40px rgba(34,211,238,0.5)" }}
            >
              {campaign?.name ?? "Lucky Draw"}
            </h1>
            <p className="text-2xl md:text-3xl text-slate-400 mb-8">
              {selectedPrize || "Select a prize"}
            </p>
            <div className="flex gap-8 text-4xl md:text-6xl font-bold mb-12">
              <span className="text-cyan-400" style={{ textShadow: "0 0 20px #22d3ee" }}>
                {tokens.length} Tokens
              </span>
              <span className="text-amber-400" style={{ textShadow: "0 0 20px #fbbf24" }}>
                {eligibleCount} Eligible
              </span>
            </div>

            {lastWinner && (
              <div
                className="mb-12 p-8 rounded-2xl border-4 border-amber-500 bg-amber-500/10 text-center animate-pulse"
                style={{ boxShadow: "0 0 60px rgba(245,158,11,0.5)" }}
              >
                <p className="text-3xl md:text-5xl font-black text-amber-400 mb-2">
                  🏆 WINNER: {lastWinner.tokenNumber}
                </p>
                <p className="text-2xl md:text-4xl font-bold">{lastWinner.customerName}</p>
                <p className="text-xl md:text-2xl text-slate-400">{lastWinner.customerPhone}</p>
                <p className="text-2xl md:text-3xl text-amber-400 mt-2">
                  Prize: {lastWinner.prizeName}
                </p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-4 items-center">
              <select
                value={selectedPrize}
                onChange={(e) => setSelectedPrize(e.target.value)}
                className="px-6 py-4 text-xl rounded-xl bg-slate-900 border-2 border-cyan-500/50 text-white"
              >
                <option value="">— Select Prize —</option>
                {prizes.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name} ({p.value.toLocaleString()} PKR)
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={runDraw}
                disabled={drawing || !selectedPrize || eligibleCount === 0}
                className="px-12 py-4 text-2xl font-bold rounded-xl bg-gradient-to-r from-cyan-500 to-amber-500 text-black hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ boxShadow: "0 0 30px rgba(34,211,238,0.5)" }}
              >
                {drawing ? "DRAWING…" : lastWinner ? "DRAW NEXT WINNER" : "START DRAW"}
              </button>
            </div>
          </>
        )}
      </div>
      <Link
        href={`/marketing/lucky-draw/draw?campaignId=${campaignId}`}
        className="fixed bottom-4 right-4 text-sm text-slate-500 hover:text-white"
      >
        Exit Live Mode
      </Link>
    </div>
  );
}
