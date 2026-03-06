"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

type Prize = {
  id: string;
  name: string;
  quantity: number;
  value: number;
};

export default function PrizesPage() {
  const searchParams = useSearchParams();
  const campaignId = searchParams?.get("campaignId") ?? "";
  const [prizes, setPrizes] = useState<Prize[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [newValue, setNewValue] = useState("");
  const [newQty, setNewQty] = useState("1");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!campaignId) {
      setLoading(false);
      return;
    }
    fetch(`/api/lucky-draw/prizes?campaignId=${campaignId}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then(setPrizes)
      .catch(() => setPrizes([]))
      .finally(() => setLoading(false));
  }, [campaignId]);

  const addPrize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campaignId || !newName.trim() || !newValue) return;
    setAdding(true);
    try {
      const res = await fetch("/api/lucky-draw/prizes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          campaignId,
          name: newName.trim(),
          value: Number(newValue),
          quantity: parseInt(newQty, 10) || 1,
        }),
      });
      if (res.ok) {
        const p = await res.json();
        setPrizes((prev) => [...prev, p]);
        setNewName("");
        setNewValue("");
        setNewQty("1");
      }
    } finally {
      setAdding(false);
    }
  };

  if (!campaignId) {
    return (
      <div className="space-y-6">
        <Link href="/marketing/lucky-draw" className="text-sm text-slate-500 hover:text-slate-700">
          ← Campaigns
        </Link>
        <p className="text-rose-600">Select a campaign first</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/marketing/lucky-draw/${campaignId}`} className="text-sm text-slate-500 hover:text-slate-700">
          ← Campaign
        </Link>
        <h1 className="text-xl font-bold text-slate-900">Prizes</h1>
      </div>

      <form onSubmit={addPrize} className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap gap-4 items-end">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Prize Name</label>
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g. Car, iPhone"
            className="w-40 px-3 py-2 rounded border border-slate-200 text-sm"
            required
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Value (PKR)</label>
          <input
            type="number"
            min="0"
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            placeholder="50000"
            className="w-28 px-3 py-2 rounded border border-slate-200 text-sm"
            required
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Quantity</label>
          <input
            type="number"
            min="1"
            value={newQty}
            onChange={(e) => setNewQty(e.target.value)}
            className="w-20 px-3 py-2 rounded border border-slate-200 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={adding}
          className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
        >
          Add Prize
        </button>
      </form>

      {loading ? (
        <div className="text-slate-500">Loading…</div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Name</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Value</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Quantity</th>
              </tr>
            </thead>
            <tbody>
              {prizes.map((p) => (
                <tr key={p.id} className="border-b border-slate-100">
                  <td className="px-4 py-3">{p.name}</td>
                  <td className="px-4 py-3">{p.value.toLocaleString()} PKR</td>
                  <td className="px-4 py-3">{p.quantity}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {prizes.length === 0 && (
            <div className="p-8 text-center text-slate-500">No prizes yet</div>
          )}
        </div>
      )}
    </div>
  );
}
