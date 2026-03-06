"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import confetti from "canvas-confetti";

type Campaign = { id: string; name: string; endDate: string; drawType?: string };
type Prize = { id: string; name: string; value: number };
type Token = { id: string; tokenNumber: string; status: string; customerName?: string; customerPhone?: string };
type Winner = { tokenNumber: string };

function useSound(_url: string) {
  return useCallback(() => {
    // Optional: add /public/sounds/drum-roll.mp3 and celebration.mp3 for sound effects
  }, []);
}

export default function DrawEventPage() {
  const searchParams = useSearchParams();
  const campaignId = searchParams?.get("campaignId") ?? "";
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [prizes, setPrizes] = useState<Prize[]>([]);
  const [tokens, setTokens] = useState<Token[]>([]);
  const [winners, setWinners] = useState<Winner[]>([]);
  const [selectedPrize, setSelectedPrize] = useState("");
  const [loading, setLoading] = useState(true);
  const [drawing, setDrawing] = useState(false);
  const [spinningToken, setSpinningToken] = useState<string | null>(null);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [lastWinner, setLastWinner] = useState<{
    tokenNumber: string;
    customerName: string;
    customerPhone: string;
    prizeName: string;
  } | null>(null);
  const playDrum = useSound("");
  const playCelebrate = useSound("");

  const fireConfetti = useCallback(() => {
    const duration = 2000;
    const end = Date.now() + duration;
    const colors = ["#f59e0b", "#10b981", "#ef4444", "#3b82f6"];
    const frame = () => {
      confetti({ particleCount: 3, spread: 70, origin: { y: 0.6 }, colors });
      if (Date.now() < end) requestAnimationFrame(frame);
    };
    frame();
  }, []);

  useEffect(() => {
    if (!campaignId) {
      setLoading(false);
      return;
    }
    Promise.all([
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
    }).finally(() => setLoading(false));
  }, [campaignId]);

  const winnerSet = new Set(winners.map((w) => w.tokenNumber));
  const activeTokens = tokens.filter(
    (t) => t.status === "ACTIVE" && !winnerSet.has(t.tokenNumber)
  );
  const eligibleCount = activeTokens.length;
  const drawType = campaign?.drawType ?? "BALL_MACHINE";

  const runDraw = async () => {
    if (!selectedPrize || !campaignId) return;
    setDrawing(true);
    setLastWinner(null);
    let intervalId: ReturnType<typeof setInterval> | null = null;

    if (activeTokens.length > 0) playDrum();

    try {
      if (drawType === "BALL_MACHINE") {
        let idx = 0;
        intervalId = setInterval(() => {
          setSpinningToken(activeTokens[idx % activeTokens.length]?.tokenNumber ?? null);
          idx++;
        }, 80);
      }

      const res = await fetch("/api/lucky-draw/draw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ campaignId, prizeName: selectedPrize }),
      });

      if (res.ok) {
        const d = await res.json();
        const winner = d.winner as {
          tokenNumber: string;
          customerName: string;
          customerPhone: string;
          prizeName: string;
        };
        if (drawType === "BALL_MACHINE" && intervalId) {
          clearInterval(intervalId);
          setSpinningToken(winner.tokenNumber);
          await new Promise((r) => setTimeout(r, 500));
          setSpinningToken(null);
        } else if (drawType === "LUCKY_WHEEL") {
          const winnerIdx = activeTokens.findIndex((t) => t.tokenNumber === winner.tokenNumber);
          const segmentDeg = 360 / Math.max(1, activeTokens.length);
          const landOn = winnerIdx >= 0 ? 360 - winnerIdx * segmentDeg - segmentDeg / 2 : 0;
          setWheelRotation((prev) => prev + 360 * 5 + landOn + Math.random() * 20);
        }
        setLastWinner(winner);
        playCelebrate();
        fireConfetti();
        const [wData, tData] = await Promise.all([
          fetch(`/api/lucky-draw/winners?campaignId=${campaignId}`, {
            credentials: "include",
          }).then((r) => (r.ok ? r.json() : [])),
          fetch(`/api/lucky-draw/tokens?campaignId=${campaignId}`, {
            credentials: "include",
          }).then((r) => (r.ok ? r.json() : [])),
        ]);
        setWinners(wData);
        setTokens(tData);
      } else {
        if (intervalId) clearInterval(intervalId);
        setSpinningToken(null);
        const d = await res.json().catch(() => ({}));
        alert((d as { error?: string }).error ?? "Draw failed");
      }
    } finally {
      if (intervalId) clearInterval(intervalId);
      setDrawing(false);
    }
  };

  if (!campaignId) {
    return (
      <div className="space-y-6">
        <Link href="/marketing/lucky-draw" className="text-sm text-slate-500">
          ← Campaigns
        </Link>
        <p className="text-rose-600">Select a campaign first</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white p-8 -m-6">
      <div className="max-w-2xl mx-auto space-y-8">
        <Link
          href={`/marketing/lucky-draw/${campaignId}`}
          className="text-slate-400 hover:text-white text-sm"
        >
          ← Exit
        </Link>
        <Link
          href={`/marketing/lucky-draw/live?campaignId=${campaignId}`}
          className="text-amber-400 hover:text-amber-300 text-sm"
        >
          📺 Live TV Mode
        </Link>
        {loading ? (
          <div className="text-slate-400">Loading…</div>
        ) : (
          <>
            <div className="text-center">
              <h1 className="text-3xl font-bold">{campaign?.name ?? "Lucky Draw"}</h1>
              <p className="text-slate-400 mt-2">
                Draw: {campaign ? new Date(campaign.endDate).toLocaleDateString() : "—"}
              </p>
              <p className="text-amber-400 text-sm mt-1">
                {drawType === "LUCKY_WHEEL" ? "Lucky Wheel" : "3D Ball Machine"}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-xl bg-slate-800 p-4 text-center">
                <p className="text-slate-400 text-sm">Total Tokens</p>
                <p className="text-2xl font-bold">{tokens.length}</p>
              </div>
              <div className="rounded-xl bg-slate-800 p-4 text-center">
                <p className="text-slate-400 text-sm">Eligible</p>
                <p className="text-2xl font-bold">{eligibleCount}</p>
              </div>
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-2">Select Prize</label>
              <select
                value={selectedPrize}
                onChange={(e) => setSelectedPrize(e.target.value)}
                className="w-full px-4 py-3 rounded-lg bg-slate-800 border border-slate-700 text-white"
              >
                <option value="">— Select —</option>
                {prizes.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name} ({p.value.toLocaleString()} PKR)
                  </option>
                ))}
              </select>
            </div>

            {drawType === "LUCKY_WHEEL" ? (
              <div className="relative flex justify-center items-center py-12">
                <div
                  className="relative w-64 h-64 rounded-full border-8 border-amber-500 bg-gradient-to-br from-slate-700 to-slate-900 transition-transform duration-[4000ms] ease-out"
                  style={{
                    transform: `rotate(${wheelRotation}deg)`,
                    boxShadow: "inset 0 0 60px rgba(245,158,11,0.3)",
                  }}
                >
                  {activeTokens.slice(0, 12).map((t, i) => (
                    <div
                      key={t.id}
                      className="absolute w-full h-full"
                      style={{
                        transform: `rotate(${i * 30}deg)`,
                      }}
                    >
                      <div
                        className="absolute left-1/2 top-2 -translate-x-1/2 text-xs font-mono font-bold text-amber-400"
                        style={{ transform: "translateY(-50%)" }}
                      >
                        {t.tokenNumber}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[12px] border-r-[12px] border-t-[24px] border-l-transparent border-r-transparent border-t-amber-400" />
              </div>
            ) : (
              drawing &&
              spinningToken && (
                <div className="rounded-xl bg-slate-800 p-8 text-center border-2 border-amber-500 animate-pulse">
                  <p className="text-amber-400 text-sm mb-2">Drawing…</p>
                  <div className="inline-flex items-center justify-center w-32 h-32 rounded-full bg-slate-700 border-4 border-amber-500 animate-spin">
                    <span className="text-2xl font-bold font-mono text-amber-400">
                      {spinningToken}
                    </span>
                  </div>
                </div>
              )
            )}

            <button
              type="button"
              onClick={runDraw}
              disabled={drawing || !selectedPrize || eligibleCount === 0}
              className="w-full py-4 rounded-xl bg-amber-500 text-slate-900 font-bold text-xl hover:bg-amber-400 disabled:opacity-50"
            >
              {drawing ? "Drawing…" : "START DRAW"}
            </button>
            {lastWinner && (
              <div className="rounded-xl bg-emerald-900/50 border border-emerald-600 p-6 text-center">
                <p className="text-emerald-400 text-sm">Winner</p>
                <p className="text-2xl font-bold mt-2">{lastWinner.tokenNumber}</p>
                <p className="text-lg mt-1">{lastWinner.customerName}</p>
                <p className="text-slate-400">{lastWinner.customerPhone}</p>
                <p className="text-amber-400 mt-2">Prize: {lastWinner.prizeName}</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
