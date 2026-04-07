"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";

type StockRow = { modelName: string; quantity: number };

function formatDate(): string {
  return new Date().toLocaleDateString("en", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default function PrintUsedStockPage() {
  const [data, setData] = useState<StockRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/inventory-control/used-stock", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Forbidden"))))
      .then(setData)
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load");
        setData([]);
      })
      .finally(() => setLoading(false));
  }, []);

  const handlePrint = () => {
    const printContent = printRef.current;
    if (!printContent) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.document.write(
      "<!DOCTYPE html><html><head><title>Used Stock List - " +
        formatDate() +
        "</title><style>body{font-family:system-ui,sans-serif;padding:20px}h1{font-size:18px;margin-bottom:8px}.meta{font-size:12px;color:#666;margin-bottom:16px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ddd;padding:8px 12px;text-align:left}th{background:#f5f5f5;font-weight:600}</style></head><body>" +
        printContent.innerHTML +
        "</body></html>"
    );
    printWindow.document.close();
    printWindow.print();
    printWindow.close();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/inventory-control" className="text-sm text-slate-500 hover:text-slate-700 mb-1 inline-block">
            ← Inventory Control
          </Link>
          <h1 className="text-xl font-semibold text-slate-900">Print Used Stock</h1>
          <p className="text-sm text-slate-500 mt-0.5">Model Name, Quantity</p>
        </div>
        <button
          onClick={handlePrint}
          disabled={loading || data.length === 0}
          className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
        >
          Print List
        </button>
      </div>

      {error && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div ref={printRef} className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50">
          <h2 className="font-semibold text-slate-900">Used Stock List</h2>
          <p className="text-xs text-slate-500">{formatDate()}</p>
        </div>
        {loading ? (
          <div className="p-8 text-center text-slate-500">Loading…</div>
        ) : data.length === 0 ? (
          <div className="p-8 text-center text-slate-500">No used stock</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 font-medium text-slate-700">Model</th>
                <th className="text-right px-4 py-3 font-medium text-slate-700">Quantity</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row, i) => (
                <tr key={i} className="border-b border-slate-100">
                  <td className="px-4 py-3">{row.modelName}</td>
                  <td className="px-4 py-3 text-right">{row.quantity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
