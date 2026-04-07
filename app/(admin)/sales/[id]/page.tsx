"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { AirasoftLogo } from "@/components/AirasoftLogo";

type Sale = {
  id: number;
  invoiceNo: string;
  date: string;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  paymentMethod: string;
  dayClosed?: boolean;
  customer: { id: number; name: string; phone?: string | null; whatsapp?: string | null; type?: string };
  lines: {
    id: number;
    salePrice: number;
    costPrice: number;
    isReturned: boolean;
    variant: {
      sku: string;
      product: { name: string };
    };
    inventory: { imei: string | null } | null;
  }[];
  luckyDrawToken?: {
    tokenNumber: string;
    status: string;
    campaignName: string;
    drawDate: string;
  } | null;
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

export default function SaleViewPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const id = params?.id as string | undefined;
  const isPrintMode = searchParams.get("print") === "1";
  const [sale, setSale] = useState<Sale | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [returningLineId, setReturningLineId] = useState<number | null>(null);
  const [exchangeLineId, setExchangeLineId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [printImeiOnInvoice, setPrintImeiOnInvoice] = useState(false);
  const [adjacent, setAdjacent] = useState<{ prevId: number | null; nextId: number | null }>({ prevId: null, nextId: null });

  useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setIsOwner(["OWNER", "SHOP_ADMIN"].includes(d?.role ?? "")))
      .catch(() => {});
  }, []);

  const ldProtected = sale?.luckyDrawToken && sale.luckyDrawToken.status === "ACTIVE";
  const dayClosed = sale?.dayClosed ?? false;
  const canReturnOrExchange = (!ldProtected || isOwner) && (!dayClosed || isOwner);

  const handleReturn = async (lineId: number, reasonInput?: string, forceReturnOverride?: boolean) => {
    const reason = (reasonInput ?? "").trim() || "Customer return";
    setActionError(null);
    setReturningLineId(lineId);
    try {
      const res = await fetch("/api/sales/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          saleLineId: lineId,
          reason,
          forceReturn: ldProtected && isOwner ? (forceReturnOverride ?? true) : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setReturningLineId(null);
      if (sale) {
        const updated = await fetch(`/api/sales/${sale.id}`, { credentials: "include" }).then((r) => r.json());
        setSale(updated);
      }
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Failed to process return");
    } finally {
      setReturningLineId(null);
    }
  };

  const handleExchange = async (lineId: number, newImeiInput?: string) => {
    const newImei = (newImeiInput ?? "").replace(/\D/g, "");
    if (newImei.length !== 15) {
      setActionError("IMEI must be exactly 15 digits.");
      return;
    }
    setActionError(null);
    setExchangeLineId(lineId);
    try {
      const res = await fetch("/api/sales/exchange", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ saleLineId: lineId, newImei: newImei, reason: "Exchange" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setExchangeLineId(null);
      if (sale) {
        const updated = await fetch(`/api/sales/${sale.id}`, { credentials: "include" }).then((r) => r.json());
        setSale(updated);
      }
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Failed to process exchange");
    } finally {
      setExchangeLineId(null);
    }
  };

  const getWhatsAppUrl = () => {
    if (!sale) return null;
    const phoneRaw = sale.customer?.whatsapp ?? sale.customer?.phone;
    if (!phoneRaw) return null;
    const phone = String(phoneRaw).replace(/\D/g, "");
    if (!phone) return null;
    const isDealer = sale?.customer?.type === "DEALER";
    const itemsText = (sale?.lines ?? [])
      .filter((l) => !l.isReturned)
      .map(
        (l) =>
          `${l.variant?.product?.name ?? "—"} | IMEI ${l.inventory?.imei ?? "—"} | Price ${formatCurrency(l.salePrice)}`
      )
      .join("\n");
    const msg = isDealer
      ? `Dealer: ${sale.customer.name}
Invoice: ${sale.invoiceNo}
Total Amount: ${formatCurrency(sale.totalAmount)}

Items:
${itemsText}`
      : `Hello ${sale.customer.name},

Invoice No: ${sale.invoiceNo}
Total: ${formatCurrency(sale.totalAmount)}
Paid: ${formatCurrency(sale.paidAmount)}
Due: ${formatCurrency(sale.dueAmount)}

Items:
${(sale.lines ?? []).filter((l) => !l.isReturned).map((l) => `• ${l.variant?.product?.name ?? "—"} | IMEI ${l.inventory?.imei ?? "—"} | ${formatCurrency(l.salePrice)}`).join("\n")}`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  };

  useEffect(() => {
    if (isPrintMode && sale) {
      const t = setTimeout(() => window.print(), 300);
      return () => clearTimeout(t);
    }
  }, [isPrintMode, sale]);

  useEffect(() => {
    if (id && sale?.id) {
      fetch(`/api/sales/adjacent?id=${id}`, { credentials: "include" })
        .then((r) => (r.ok ? r.json() : { prevId: null, nextId: null }))
        .then((d) => setAdjacent({ prevId: d.prevId ?? null, nextId: d.nextId ?? null }))
        .catch(() => setAdjacent({ prevId: null, nextId: null }));
    }
  }, [id, sale?.id]);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      setFetchError("Invalid sale ID");
      return;
    }
    let cancelled = false;
    setFetchError(null);
    fetch(`/api/sales/${id}`, { credentials: "include" })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (cancelled) return;
        if (!r.ok) {
          setSale(null);
          setFetchError(data.error ?? "Failed to load sale");
          return;
        }
        if (data && typeof data.id === "number" && data.customer != null) {
          setSale(data as Sale);
        } else {
          setSale(null);
          setFetchError("Invalid sale data");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSale(null);
          setFetchError("Something went wrong");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <span className="text-slate-500">Loading…</span>
      </div>
    );
  }

  if (!sale) {
    return (
      <div className="space-y-6">
        <Link href="/sales" className="text-sm font-medium text-slate-500 hover:text-slate-700">
          ← Sales
        </Link>
        <p className="text-slate-600">{fetchError ?? "Sale not found."}</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <div className="mx-auto flex w-full max-w-[1800px] flex-1 flex-col p-3 md:p-4">
        <div className="mb-2 flex items-center gap-2 print:hidden">
          <Link href="/sales" className="text-xs font-medium text-slate-500 hover:text-slate-700">← Sales</Link>
          <span className="text-slate-300">|</span>
          <span className="text-sm font-semibold text-slate-800">Invoice {sale.invoiceNo}</span>
          {getWhatsAppUrl() && (
            <a href={getWhatsAppUrl()!} target="_blank" rel="noopener noreferrer" className="ml-2 flex items-center gap-1 rounded-lg bg-[#25D366] px-2 py-1 text-xs font-medium text-white hover:bg-[#20BD5A]">
              <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" /></svg>
              WhatsApp
            </a>
          )}
        </div>

      {actionError && (
        <div className="rounded-lg px-4 py-2 text-sm font-medium bg-rose-100 text-rose-800 print:hidden">
          {actionError}
        </div>
      )}

      <div
        id="sale-invoice"
        className="max-w-2xl mx-auto bg-white rounded-xl shadow-sm border border-slate-200 p-10 print:shadow-none print:border-0"
      >
        <div className="text-center mb-10">
          <div className="flex justify-center mb-2">
            <AirasoftLogo size={40} showText />
          </div>
          <p className="text-sm text-slate-500 mt-2">Sale Invoice</p>
        </div>

        {dayClosed && !isOwner && (
          <div className="mb-6 rounded-lg bg-slate-100 border border-slate-300 px-4 py-3 text-sm font-medium text-slate-700 print:hidden">
            This day is closed. Invoices cannot be edited. Contact admin to unlock.
          </div>
        )}
        {ldProtected && (
          <div className="mb-6 rounded-lg bg-amber-50 border border-amber-200 px-4 py-3 text-sm font-medium text-amber-800 print:hidden">
            Lucky Draw Protected Sale — Token: {sale.luckyDrawToken?.tokenNumber} • Campaign: {sale.luckyDrawToken?.campaignName}
          </div>
        )}

        <div className="grid grid-cols-2 gap-8 mb-8 text-sm">
          <div>
            <p className="text-slate-600 font-medium mb-1">Invoice</p>
            <p className="text-slate-900 font-semibold">{sale.invoiceNo}</p>
            <p className="text-slate-600 mt-2">Date: {formatDate(sale.date)}</p>
            <p className="text-slate-600">Payment: {sale.paymentMethod}</p>
          </div>
          <div className="text-right">
            <p className="text-slate-600 font-medium mb-1">Customer</p>
            <p className="text-slate-900 font-semibold">{sale.customer?.name ?? "—"}</p>
          </div>
        </div>

        {(() => {
          const activeLines = (sale.lines ?? []).filter((l) => !l.isReturned);
          const imeiCount = activeLines.filter((l) => l.inventory?.imei).length;
          return (
        <table className="w-full text-sm border-collapse mb-8">
          <thead>
            <tr className="border-b-2 border-slate-300">
              <th className="text-left py-3 px-1 font-medium text-slate-600">#</th>
              <th className="text-left py-3 px-1 font-medium text-slate-600">Product / Variant</th>
              <th className="text-left py-3 px-1 font-medium text-slate-600">
                IMEI {imeiCount > 0 ? `(${imeiCount})` : ""}
              </th>
              <th className="text-right py-3 px-1 font-medium text-slate-600">Price</th>
              <th className="text-left py-3 px-1 font-medium text-slate-600 print:hidden">Actions</th>
            </tr>
          </thead>
          <tbody>
            {(sale.lines ?? []).map((line, idx) => (
              <tr key={line.id} className={`border-b border-slate-200 ${line.isReturned ? "opacity-60 bg-slate-50" : ""}`}>
                <td className="py-3 px-1 text-slate-500">{idx + 1}</td>
                <td className="py-3 px-1 text-slate-800">
                  {line.variant?.product?.name ?? "—"} ({line.variant?.sku})
                </td>
                <td className="py-3 px-1 text-slate-600 font-mono text-xs">
                  {line.inventory?.imei ?? "—"}
                </td>
                <td className="py-3 px-1 text-right text-slate-800">
                  {formatCurrency(line.salePrice)}
                </td>
                <td className="py-3 px-1 print:hidden">
                {!line.isReturned && line.inventory?.imei ? (
                    canReturnOrExchange ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const reason = ldProtected && isOwner
                            ? prompt("Return reason (Owner Override - will cancel Lucky Draw token):")
                            : prompt("Return reason:");
                          if (reason != null) handleReturn(line.id, reason);
                        }}
                        disabled={returningLineId !== null}
                        className={`text-xs px-2 py-1 rounded border ${ldProtected && isOwner ? "border-amber-300 text-amber-800 bg-amber-50" : "border-rose-200 text-rose-700 hover:bg-rose-50"}`}
                      >
                        {ldProtected && isOwner ? "Force Return (Owner)" : "Return"}
                      </button>
                      {!ldProtected && (
                      <button
                        type="button"
                        onClick={() => {
                          const newImei = prompt("Enter new 15-digit IMEI for exchange:");
                          if (newImei) handleExchange(line.id, newImei);
                        }}
                        disabled={exchangeLineId !== null}
                        className="text-xs px-2 py-1 rounded border border-amber-200 text-amber-700 hover:bg-amber-50"
                      >
                        Exchange
                      </button>
                      )}
                    </div>
                    ) : (
                      <span className="text-xs text-amber-600">Lucky Draw protected</span>
                    )
                ) : line.isReturned ? (
                  <span className="text-xs text-slate-500">Returned</span>
                ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
          );
        })()}

        <div className="border-t-2 border-slate-300 pt-6 mt-1 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-slate-600">Total Amount</span>
            <span className="font-semibold text-slate-900">
              {formatCurrency(sale.totalAmount)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Paid Amount</span>
            <span className="text-slate-800">{formatCurrency(sale.paidAmount)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Due Amount</span>
            <span className="font-semibold text-amber-700">
              {formatCurrency(sale.dueAmount)}
            </span>
          </div>
        </div>

        <div className="border-t border-slate-200 pt-8 mt-8">
          <div className="h-12 border-b border-slate-300" />
          <p className="text-xs text-slate-500 mt-1">Authorized Signature</p>
        </div>
      </div>

      {/* Bottom toolbar: Invoice View | Previous | Next | Print IMEI | Print */}
      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm print:hidden">
        <Link href="/sales" className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
          Invoice View
        </Link>
        {adjacent.prevId != null ? (
          <Link href={`/sales/${adjacent.prevId}`} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
            ← Previous
          </Link>
        ) : (
          <button type="button" disabled className="cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-400">
            ← Previous
          </button>
        )}
        {adjacent.nextId != null ? (
          <Link href={`/sales/${adjacent.nextId}`} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Next →
          </Link>
        ) : (
          <button type="button" disabled className="cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-400">
            Next →
          </button>
        )}
        <label className="ml-2 flex items-center gap-1.5 text-sm text-slate-700">
          <input type="checkbox" checked={printImeiOnInvoice} onChange={(e) => setPrintImeiOnInvoice(e.target.checked)} className="rounded border-slate-300" />
          Print IMEI on Invoice
        </label>
        <button
          type="button"
          onClick={() => { const showImei = printImeiOnInvoice ? "1" : "0"; window.open(`/print/invoice/${id}?showImei=${showImei}`, "_blank"); }}
          className="ml-auto rounded-lg bg-slate-800 px-4 py-1.5 text-sm font-medium text-white hover:bg-slate-700"
        >
          Print
        </button>
      </div>
      </div>
    </div>
  );
}
