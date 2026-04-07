"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function CreateCampaignPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [prizeValue, setPrizeValue] = useState("");
  const [minimumInvoiceAmount, setMinimumInvoiceAmount] = useState("");
  const [estimatedSales, setEstimatedSales] = useState("100");
  const [eligibleProducts, setEligibleProducts] = useState("");
  const [drawType, setDrawType] = useState<"BALL_MACHINE" | "LUCKY_WHEEL">("BALL_MACHINE");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const eligible = eligibleProducts
        .split(/[,\s]+/)
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !isNaN(n) && n > 0);
      const res = await fetch("/api/lucky-draw/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: name.trim(),
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          prizeValue: Number(prizeValue) || 0,
          minimumInvoiceAmount: Number(minimumInvoiceAmount) || 0,
          estimatedSales: Number(estimatedSales) || 100,
          eligibleProducts: eligible,
          drawType,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error((d as { error?: string }).error ?? "Failed to create");
      }
      const campaign = await res.json();
      router.push(`/marketing/lucky-draw/${campaign.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "w-full px-4 py-2 rounded-lg border border-slate-200 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-300";
  const labelCls = "block text-sm font-medium text-slate-700 mb-1";

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <Link href="/marketing/lucky-draw" className="text-sm text-slate-500 hover:text-slate-700">
          ← Campaigns
        </Link>
        <h1 className="text-xl font-bold text-slate-900">Create Lucky Draw Campaign</h1>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div>
          <label className={labelCls}>Campaign Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Summer Lucky Draw 2025"
            className={inputCls}
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={inputCls}
              required
            />
          </div>
          <div>
            <label className={labelCls}>End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className={inputCls}
              required
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Prize Value (PKR)</label>
            <input
              type="number"
              min="0"
              step="1"
              value={prizeValue}
              onChange={(e) => setPrizeValue(e.target.value)}
              placeholder="50000"
              className={inputCls}
              required
            />
          </div>
          <div>
            <label className={labelCls}>Minimum Invoice Amount (PKR)</label>
            <input
              type="number"
              min="0"
              step="1"
              value={minimumInvoiceAmount}
              onChange={(e) => setMinimumInvoiceAmount(e.target.value)}
              placeholder="10000"
              className={inputCls}
              required
            />
          </div>
        </div>
        <div>
          <label className={labelCls}>Estimated Sales (for fundPerSale)</label>
          <input
            type="number"
            min="1"
            value={estimatedSales}
            onChange={(e) => setEstimatedSales(e.target.value)}
            className={inputCls}
          />
          <p className="text-xs text-slate-500 mt-1">
            fundPerSale = prizeValue / estimatedSales
          </p>
        </div>
        <div>
          <label className={labelCls}>Draw Type</label>
          <select
            value={drawType}
            onChange={(e) => setDrawType(e.target.value as "BALL_MACHINE" | "LUCKY_WHEEL")}
            className={inputCls}
          >
            <option value="BALL_MACHINE">3D Ball Machine</option>
            <option value="LUCKY_WHEEL">Lucky Wheel</option>
          </select>
        </div>
        <div>
          <label className={labelCls}>Eligible Product Variant IDs (comma-separated, leave empty for all)</label>
          <input
            type="text"
            value={eligibleProducts}
            onChange={(e) => setEligibleProducts(e.target.value)}
            placeholder="e.g. 1, 2, 3"
            className={inputCls}
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="w-full py-3 rounded-lg bg-slate-900 text-white font-medium hover:bg-slate-800 disabled:opacity-50"
        >
          {saving ? "Creating…" : "Create Campaign"}
        </button>
      </form>
    </div>
  );
}
