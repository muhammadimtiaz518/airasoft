"use client";

import React, { useState } from "react";
import Link from "next/link";

function formatDate(s: string): string {
  try {
    return new Date(s).toLocaleDateString("en", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return s;
  }
}

export default function WarrantyCheckPage() {
  const [imei, setImei] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [results, setResults] = useState<Record<string, unknown>[] | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imei.trim() && !customerName.trim()) return;
    setLoading(true);
    setResults(null);
    try {
      const params = new URLSearchParams();
      if (imei.trim()) params.set("imei", imei.trim());
      if (customerName.trim()) params.set("customerName", customerName.trim());
      const res = await fetch(`/api/warranties?${params}`, { credentials: "include" });
      const data = await res.json();
      setResults(Array.isArray(data) ? data : []);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <Link href="/warranty" className="text-sm text-slate-500 hover:text-slate-700">
        ← Warranty
      </Link>
      <h1 className="text-xl font-semibold text-slate-900">Warranty Check</h1>
      <p className="text-sm text-slate-600">Search by IMEI or customer name for instant warranty details.</p>

      <form onSubmit={handleSearch} className="flex gap-3 flex-wrap">
        <input
          type="text"
          placeholder="IMEI (15 digits)"
          className="px-4 py-2.5 text-sm rounded-lg border border-slate-200 w-48"
          value={imei}
          onChange={(e) => setImei(e.target.value.replace(/\D/g, "").slice(0, 15))}
        />
        <input
          type="text"
          placeholder="Customer name"
          className="px-4 py-2.5 text-sm rounded-lg border border-slate-200 flex-1 min-w-[160px]"
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
        />
        <button
          type="submit"
          disabled={loading || (!imei.trim() && !customerName.trim())}
          className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
        >
          {loading ? "Searching…" : "Search"}
        </button>
      </form>

      {results !== null && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          {results.length === 0 ? (
            <div className="p-8 text-center text-slate-500">No warranty found.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {results.map((w) => (
                <div key={String(w.id)} className="p-4">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-slate-500">IMEI:</span>{" "}
                      <span className="font-mono font-medium">{String(w.imei)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Model:</span> {String(w.model)}
                    </div>
                    <div>
                      <span className="text-slate-500">Customer:</span>{" "}
                      {(w.customer as { name?: string })?.name ?? "—"}
                    </div>
                    <div>
                      <span className="text-slate-500">Sale Date:</span> {formatDate(String(w.saleDate))}
                    </div>
                    <div>
                      <span className="text-slate-500">Expiry:</span> {formatDate(String(w.expiryDate))}
                    </div>
                    <div>
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                        (w.status as string) === "ACTIVE" ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-600"
                      }`}>
                        {String(w.status ?? "—")}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
