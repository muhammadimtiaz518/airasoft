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
  customer: { id: number; name: string; phone?: string | null };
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
      month: "short",
      day: "numeric",
    });
  } catch {
    return s;
  }
}

export default function ThermalPrintPage({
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
      <div className="flex items-center justify-center p-8">
        <span className="text-slate-500 text-sm">Loading…</span>
      </div>
    );
  }

  if (!sale) {
    return (
      <div className="p-8 text-center text-slate-600 text-sm">
        Sale not found.
      </div>
    );
  }

  const exchangeVal = sale.exchangeItem?.value ?? 0;
  const finalPayable = Math.max(0, sale.totalAmount - exchangeVal);
  const change = Math.max(0, sale.paidAmount - finalPayable);
  const shopName = sale.shop?.name ?? "Airasoft";

  return (
    <div
      className="bg-white p-4 text-black font-mono text-xs antialiased"
      style={{ width: "80mm", maxWidth: "80mm", margin: "0 auto" }}
    >
      <style>
        {`@media print { body { margin: 0; padding: 0; background: white; } @page { size: 80mm auto; margin: 0; } }`}
      </style>

      <div className="text-center border-b border-black pb-2 mb-2">
        <p className="font-bold text-sm uppercase tracking-wide">{shopName}</p>
        {sale.shop?.city && (
          <p className="text-[10px]">{sale.shop.city}</p>
        )}
      </div>

      <div className="space-y-1 mb-3">
        <p>Invoice: {sale.invoiceNo}</p>
        <p>Date: {formatDate(sale.date)}</p>
        <p>Customer: {sale.customer?.name ?? "—"}</p>
      </div>

      <div className="border-t border-b border-black py-2 my-2">
        <div className="grid grid-cols-[1fr_auto_auto] gap-x-2 gap-y-1 text-[10px]">
          <span className="font-semibold">Product</span>
          <span className="font-semibold">IMEI</span>
          <span className="font-semibold text-right">Price</span>
          {(sale.lines ?? []).filter((l) => !l.isReturned).map((line) => (
            <React.Fragment key={line.id}>
              <span className="truncate">
                {line.variant?.product?.name ?? "—"} ({line.variant?.sku ?? "—"})
              </span>
              <span className="font-mono">{line.inventory?.imei ?? "—"}</span>
              <span className="text-right">{formatCurrency(line.salePrice)}</span>
            </React.Fragment>
          ))}
        </div>
      </div>

      <div className="space-y-1 text-[11px]">
        <p className="flex justify-between">
          <span>Total:</span>
          <span className="font-bold">{formatCurrency(sale.totalAmount)}</span>
        </p>
        {exchangeVal > 0 && (
          <p className="flex justify-between">
            <span>Exchange ({sale.exchangeItem?.model ?? "—"}):</span>
            <span>−{formatCurrency(exchangeVal)}</span>
          </p>
        )}
        {exchangeVal > 0 && (
          <p className="flex justify-between font-semibold">
            <span>Final Payable:</span>
            <span>{formatCurrency(finalPayable)}</span>
          </p>
        )}
        <p className="flex justify-between">
          <span>Paid:</span>
          <span>{formatCurrency(sale.paidAmount)}</span>
        </p>
        {sale.paymentMethod === "Cash" && change > 0 && (
          <p className="flex justify-between">
            <span>Change:</span>
            <span>{formatCurrency(change)}</span>
          </p>
        )}
      </div>

      <div className="text-center mt-6 pt-4 border-t border-black">
        <p className="text-[10px]">Thank you for your purchase!</p>
        <p className="text-[10px] mt-1">Please retain this receipt.</p>
      </div>
    </div>
  );
}
