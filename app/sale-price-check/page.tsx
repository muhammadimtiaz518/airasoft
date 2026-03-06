"use client";

import React, { useState } from "react";
import Link from "next/link";

function formatCurrency(val: number): string {
  return new Intl.NumberFormat("en-PK", {
    style: "decimal",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(val);
}

export default function SalePriceCheckPage() {
  const [imei, setImei] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    found: boolean;
    productName?: string;
    walkInPrice?: number;
    dealerPrice?: number;
    status?: string;
    error?: string;
  } | null>(null);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = imei.replace(/\D/g, "");
    if (trimmed.length !== 15) {
      setResult({ found: false, error: "IMEI must be exactly 15 digits." });
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch(
        `/api/inventory/find-by-imei?imei=${encodeURIComponent(trimmed)}&customerType=WALK_IN`,
        { credentials: "include" }
      );
      const data = await res.json();
      if (res.ok && data.found) {
        setResult({
          found: true,
          productName: data.item?.productName ?? data.item?.model,
          walkInPrice: data.item?.walkInPrice ?? data.item?.price,
          dealerPrice: data.item?.dealerPrice,
          status: data.item?.status,
        });
      } else {
        setResult({
          found: false,
          error: data.error ?? "IMEI not found",
        });
      }
    } catch {
      setResult({ found: false, error: "Search failed" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Sale Price Check</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Enter IMEI to check sale price. Staff can view prices when enabled in Settings.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm max-w-md">
        <form onSubmit={handleSearch} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">IMEI</label>
            <input
              type="text"
              value={imei}
              onChange={(e) => setImei(e.target.value.replace(/\D/g, "").slice(0, 15))}
              placeholder="15 digits"
              autoFocus
              className="w-full px-4 py-3 text-lg font-mono rounded-lg border border-slate-200 focus:ring-2 focus:ring-slate-300 focus:border-slate-400"
              maxLength={15}
            />
          </div>
          <button
            type="submit"
            disabled={loading || imei.replace(/\D/g, "").length !== 15}
            className="w-full py-3 rounded-lg bg-slate-800 text-white font-medium hover:bg-slate-700 disabled:opacity-50"
          >
            {loading ? "Checking…" : "Check Price"}
          </button>
        </form>

        {result && (
          <div className={`mt-6 p-4 rounded-lg ${result.found ? "bg-emerald-50 border border-emerald-200" : "bg-rose-50 border border-rose-200"}`}>
            {result.found ? (
              <>
                <p className="font-medium text-slate-900">{result.productName}</p>
                <p className="text-2xl font-bold text-emerald-700 mt-2">
                  {result.walkInPrice != null ? `PKR ${formatCurrency(result.walkInPrice)}` : "Price not available"}
                </p>
                {result.dealerPrice != null && (
                  <p className="text-sm text-slate-600 mt-1">Dealer: PKR {formatCurrency(result.dealerPrice)}</p>
                )}
              </>
            ) : (
              <p className="text-rose-700">{result.error}</p>
            )}
          </div>
        )}
      </div>

      <p className="text-sm text-slate-500">
        <Link href="/pos" className="text-slate-700 hover:underline">Go to POS</Link> for full sales with IMEI scan.
      </p>
    </div>
  );
}
