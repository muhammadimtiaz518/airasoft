"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

type Token = {
  id: string;
  tokenNumber: string;
  customerName: string;
  customerPhone: string;
  invoiceId: number;
  amount: number;
  status: string;
  createdAt: string;
  campaign?: { name: string; endDate: string };
};

export default function TokensPage() {
  const searchParams = useSearchParams();
  const campaignId = searchParams?.get("campaignId") ?? "";
  const [tokens, setTokens] = useState<Token[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const url = campaignId ? `/api/lucky-draw/tokens?campaignId=${campaignId}` : "/api/lucky-draw/tokens";
    fetch(url, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then(setTokens)
      .catch(() => setTokens([]))
      .finally(() => setLoading(false));
  }, [campaignId]);

  return (
    <div className="space-y-6">
      <div>
        <Link href={campaignId ? `/marketing/lucky-draw/${campaignId}` : "/marketing/lucky-draw"} className="text-sm text-slate-500 hover:text-slate-700">
          ← Back
        </Link>
        <h1 className="text-xl font-bold text-slate-900">Token Pool</h1>
      </div>

      {loading ? (
        <div className="text-slate-500">Loading…</div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Token</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Customer</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Phone</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Invoice</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Amount</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Status</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Date</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">QR</th>
              </tr>
            </thead>
            <tbody>
              {tokens.map((t) => (
                <tr key={t.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono">{t.tokenNumber}</td>
                  <td className="px-4 py-3">{t.customerName}</td>
                  <td className="px-4 py-3">{t.customerPhone}</td>
                  <td className="px-4 py-3">#{t.invoiceId}</td>
                  <td className="px-4 py-3">{t.amount.toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 text-xs rounded ${t.status === "ACTIVE" ? "bg-emerald-100 text-emerald-800" : t.status === "WON" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"}`}>
                      {t.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">{new Date(t.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <Link href={`/marketing/lucky-draw/token/${t.id}/qr`} className="text-xs text-slate-600 hover:text-slate-900">
                      View QR
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {tokens.length === 0 && (
            <div className="p-8 text-center text-slate-500">No tokens yet</div>
          )}
        </div>
      )}
    </div>
  );
}
