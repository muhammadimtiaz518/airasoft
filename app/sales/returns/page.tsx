"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type Sale = {
  id: number;
  invoiceNo: string;
  customer: { id: number; name: string };
  lines: {
    id: number;
    salePrice: number;
    isReturned: boolean;
    variant: { sku: string; product: { name: string } };
    inventory: { imei: string | null } | null;
  }[];
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

export default function SalesReturnsPage() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/sales")
      .then((r) => r.json())
      .then((data) => setSales(Array.isArray(data) ? data : []))
      .catch(() => setSales([]))
      .finally(() => setLoading(false));
  }, []);

  const returnableLines = sales.flatMap((s) =>
    s.lines
      .filter((l) => !l.isReturned && l.inventory?.imei)
      .map((l) => ({ ...l, sale: s }))
  );

  return (
    <div className="space-y-6">
      <div>
        <Link href="/sales" className="text-sm font-medium text-slate-500 hover:text-slate-700 mb-1 inline-block">
          ← Sales
        </Link>
        <h2 className="text-lg font-semibold text-slate-900">Returns & Exchanges</h2>
        <p className="text-sm text-slate-500 mt-1">
          Process returns from the sale invoice view. Go to a sale and use the Return/Exchange actions on each line.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-4 py-3 font-medium text-slate-600">Invoice</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Customer</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">IMEI</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Variant</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Price</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Status</th>
              <th className="w-24" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                  Loading…
                </td>
              </tr>
            ) : returnableLines.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                  No returnable lines. All IMEI lines have been returned or there are no sales.
                </td>
              </tr>
            ) : (
              returnableLines.map((l) => (
                <tr key={l.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                  <td className="px-4 py-3">
                    <Link
                      href={`/sales/${l.sale.id}`}
                      className="text-slate-800 font-medium hover:text-slate-900"
                    >
                      {l.sale.invoiceNo}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{l.sale.customer?.name ?? "—"}</td>
                  <td className="px-4 py-3 font-mono text-slate-600">{l.inventory?.imei ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {l.variant?.product?.name} ({l.variant?.sku})
                  </td>
                  <td className="px-4 py-3 text-right text-slate-800">{formatCurrency(l.salePrice)}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex px-2 py-0.5 rounded text-xs font-medium bg-emerald-100 text-emerald-800">
                      Eligible
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/sales/${l.sale.id}`}
                      className="text-sm font-medium text-slate-700 hover:text-slate-900"
                    >
                      Process
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
