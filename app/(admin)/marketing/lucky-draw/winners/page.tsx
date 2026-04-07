"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

type Winner = {
  id: string;
  tokenNumber: string;
  customerName: string;
  customerPhone: string;
  prizeName: string;
  createdAt: string;
};

export default function WinnersPage() {
  const searchParams = useSearchParams();
  const campaignId = searchParams?.get("campaignId") ?? "";
  const [winners, setWinners] = useState<Winner[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const url = campaignId ? `/api/lucky-draw/winners?campaignId=${campaignId}` : "/api/lucky-draw/winners";
    fetch(url, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then(setWinners)
      .catch(() => setWinners([]))
      .finally(() => setLoading(false));
  }, [campaignId]);

  return (
    <div className="space-y-6">
      <div>
        <Link href={campaignId ? `/marketing/lucky-draw/${campaignId}` : "/marketing/lucky-draw"} className="text-sm text-slate-500 hover:text-slate-700">← Back</Link>
        <h1 className="text-xl font-bold text-slate-900">Winners</h1>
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
                <th className="text-left px-4 py-3 font-medium text-slate-700">Prize</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Date</th>
              </tr>
            </thead>
            <tbody>
              {winners.map((w) => (
                <tr key={w.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono">{w.tokenNumber}</td>
                  <td className="px-4 py-3">{w.customerName}</td>
                  <td className="px-4 py-3">{w.customerPhone}</td>
                  <td className="px-4 py-3 font-medium">{w.prizeName}</td>
                  <td className="px-4 py-3">{new Date(w.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {winners.length === 0 && <div className="p-8 text-center text-slate-500">No winners yet</div>}
        </div>
      )}
    </div>
  );
}
