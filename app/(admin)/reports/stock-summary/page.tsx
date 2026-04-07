"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type StockSummaryRow = {
  variantId: number;
  productName: string;
  sku: string;
  totalInStock: number;
  totalSold: number;
  stockValue: number;
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

export default function StockSummaryPage() {
  const [data, setData] = useState<StockSummaryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/reports/stock-summary");
      if (!res.ok) throw new Error("Failed to fetch report");
      const json = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load report");
      setData([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const totalValue = data.reduce((sum, r) => sum + r.stockValue, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link
            href="/reports"
            className="text-sm font-medium text-slate-500 hover:text-slate-700 mb-1 inline-block"
          >
            ← Reports
          </Link>
          <h1 className="text-xl font-semibold text-slate-900">Stock Summary</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Product stock levels and inventory value
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-4 py-3 font-medium text-slate-600">Product</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">SKU</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">In Stock</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Sold</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Stock Value</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                  Loading...
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                  No inventory data.
                </td>
              </tr>
            ) : (
              data.map((row) => (
                <tr
                  key={row.variantId}
                  className="border-b border-slate-100 hover:bg-slate-50/50"
                >
                  <td className="px-4 py-3 text-slate-800 font-medium">
                    {row.productName}
                  </td>
                  <td className="px-4 py-3 text-slate-600 font-mono text-xs">
                    {row.sku ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-800">
                    {row.totalInStock}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-600">
                    {row.totalSold}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-slate-800">
                    {formatCurrency(row.stockValue)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        {data.length > 0 && (
          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 text-sm font-medium text-slate-600 flex justify-end gap-8">
            <span>Total Stock Value: {formatCurrency(totalValue)}</span>
          </div>
        )}
      </div>
    </div>
  );
}
