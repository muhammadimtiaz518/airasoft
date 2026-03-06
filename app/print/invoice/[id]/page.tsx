"use client";

import React, { useState, useEffect } from "react";

type Sale = {
  id: number;
  invoiceNo: string;
  date: string;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  paymentMethod: string;
  shop?: { name: string; city?: string | null } | null;
  customer: { id: number; name: string; phone?: string | null; type?: string };
  exchangeItem?: { model: string; imei?: string | null; condition: string; value: number } | null;
  lines: {
    id: number;
    salePrice: number;
    isReturned?: boolean;
    variant: { sku: string; product: { name: string } };
    inventory: { imei: string | null } | null;
  }[];
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

function formatDate(s: string): string {
  try {
    return new Date(s).toLocaleDateString("en-CA", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return s;
  }
}

export default function InvoicePrintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [sale, setSale] = useState<Sale | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    params.then((p) => {
      fetch(`/api/sales/${p.id}`, { credentials: "include" })
        .then((r) => r.json())
        .then((data) => {
          if (!cancelled) setSale(data);
        })
        .catch(() => {
          if (!cancelled) setSale(null);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    });
    return () => {
      cancelled = true;
    };
  }, [params]);

  useEffect(() => {
    if (sale && !loading) {
      const t = setTimeout(() => window.print(), 400);
      return () => clearTimeout(t);
    }
  }, [sale, loading]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <span className="text-slate-500">Loading…</span>
      </div>
    );
  }

  if (!sale) {
    return (
      <div className="p-12 text-center text-slate-600">
        Sale not found.
      </div>
    );
  }

  const shopName = sale.shop?.name ?? "Airasoft";
  const activeLines = (sale.lines ?? []).filter((l) => !l.isReturned);
  const exchangeVal = sale.exchangeItem?.value ?? 0;
  const finalPayable = Math.max(0, sale.totalAmount - exchangeVal);

  return (
    <div className="bg-white text-slate-900 p-12 max-w-[210mm] mx-auto">
      <style>
        {`@media print { body { margin: 0; padding: 0; background: white; } @page { size: A4; margin: 15mm; } }`}
      </style>

      {/* Shop Header */}
      <div className="mb-10 pb-6 border-b-2 border-slate-200">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{shopName}</h1>
        {sale.shop?.city && (
          <p className="text-slate-600 mt-1">{sale.shop.city}</p>
        )}
        <p className="text-sm text-slate-500 mt-2">Sale Invoice</p>
      </div>

      {/* Invoice & Customer */}
      <div className="grid grid-cols-2 gap-8 mb-8 text-sm">
        <div>
          <p className="text-slate-600 font-medium mb-1">Invoice Number</p>
          <p className="text-slate-900 font-bold text-lg">{sale.invoiceNo}</p>
          <p className="text-slate-600 mt-2">Date: {formatDate(sale.date)}</p>
          <p className="text-slate-600">Payment: {sale.paymentMethod}</p>
        </div>
        <div className="text-right">
          <p className="text-slate-600 font-medium mb-1">Customer</p>
          <p className="text-slate-900 font-bold">{sale.customer?.name ?? "—"}</p>
          {sale.customer?.type && (
            <p className="text-slate-600 mt-1">
              Type: <span className="font-medium">{sale.customer.type}</span>
            </p>
          )}
          {sale.customer?.phone && (
            <p className="text-slate-600 mt-1">Phone: {sale.customer.phone}</p>
          )}
        </div>
      </div>

      {/* Items Table */}
      <table className="w-full text-sm border-collapse mb-8">
        <thead>
          <tr className="border-b-2 border-slate-200">
            <th className="text-left py-3 font-semibold text-slate-600">Product</th>
            <th className="text-left py-3 font-semibold text-slate-600">IMEI</th>
            <th className="text-right py-3 font-semibold text-slate-600">Price</th>
            <th className="text-left py-3 font-semibold text-slate-600">Customer Type</th>
          </tr>
        </thead>
        <tbody>
          {activeLines.map((line) => (
            <tr key={line.id} className="border-b border-slate-100">
              <td className="py-3 text-slate-800">
                {line.variant?.product?.name ?? "—"} ({line.variant?.sku ?? "—"})
              </td>
              <td className="py-3 text-slate-600 font-mono">
                {line.inventory?.imei ?? "—"}
              </td>
              <td className="py-3 text-right text-slate-800">
                {formatCurrency(line.salePrice)}
              </td>
              <td className="py-3 text-slate-600">
                {sale.customer?.type ?? "WALK_IN"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Summary */}
      <div className="border-t-2 border-slate-200 pt-6 space-y-2 text-sm">
        <div className="flex justify-between py-1">
          <span className="text-slate-600">Total</span>
          <span className="font-bold text-slate-900">
            {formatCurrency(sale.totalAmount)}
          </span>
        </div>
        {exchangeVal > 0 && (
          <>
            <div className="flex justify-between py-1 text-amber-700">
              <span>Exchange Phone ({sale.exchangeItem?.model ?? "—"})</span>
              <span>−{formatCurrency(exchangeVal)}</span>
            </div>
            <div className="flex justify-between py-1 font-semibold">
              <span className="text-slate-700">Final Payable</span>
              <span className="text-slate-900">{formatCurrency(finalPayable)}</span>
            </div>
          </>
        )}
        <div className="flex justify-between py-1">
          <span className="text-slate-600">Paid</span>
          <span className="text-slate-800">{formatCurrency(sale.paidAmount)}</span>
        </div>
        <div className="flex justify-between py-1">
          <span className="text-slate-600">Balance</span>
          <span className={`font-semibold ${sale.dueAmount > 0 ? "text-amber-700" : "text-slate-800"}`}>
            {formatCurrency(sale.dueAmount)}
          </span>
        </div>
      </div>

      <div className="mt-12 pt-8 border-t border-slate-200">
        <div className="h-12 border-b border-slate-400 w-48" />
        <p className="text-xs text-slate-500 mt-1">Authorized Signature</p>
      </div>
    </div>
  );
}
