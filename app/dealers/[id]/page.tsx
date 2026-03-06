"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";

type Dealer = {
  id: number;
  name: string;
  shopName?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  address?: string | null;
  city?: string | null;
  creditLimit?: number | null;
  balance: number;
  status: string;
  notes?: string | null;
  sales: {
    id: number;
    invoiceNo: string;
    date: string;
    totalAmount: number;
    paidAmount: number;
    dueAmount: number;
    lines: { salePrice: number; isReturned: boolean }[];
  }[];
  ledgerEntries: { id: string; type: string; description: string | null; debit: number; credit: number; balance: number; createdAt: string }[];
  paymentHistory: { id: string; description: string | null; credit: number; createdAt: string }[];
  dealerReturns: { id: number; imei: string; reason: string; resolution: string; date: string }[];
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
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

export default function DealerProfilePage() {
  const params = useParams();
  const id = params.id as string;
  const [dealer, setDealer] = useState<Dealer | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    fetch(`/api/dealers/${id}`, { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setDealer(data))
      .catch(() => setDealer(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <span className="text-slate-500">Loading…</span>
      </div>
    );
  }

  if (!dealer) {
    return (
      <div className="space-y-6">
        <Link href="/dealers" className="text-slate-500 hover:text-slate-700">
          ← Dealers
        </Link>
        <p className="text-slate-600">Dealer not found.</p>
      </div>
    );
  }

  const phonesSold = (s: Dealer["sales"][0]) =>
    s.lines.filter((l) => !l.isReturned).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-start gap-4">
        <div className="flex items-center gap-4">
          <Link href="/dealers" className="text-slate-500 hover:text-slate-700">
            ← Dealers
          </Link>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {dealer.name} {dealer.shopName ? `(${dealer.shopName})` : ""}
            </h2>
            <span
              className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                dealer.status === "BLOCKED" ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800"
              }`}
            >
              {dealer.status}
            </span>
          </div>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/dealer-payments?dealerId=${dealer.id}`}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
          >
            Record Payment
          </Link>
          <Link
            href={`/dealers/${dealer.id}/ledger`}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 hover:bg-slate-50"
          >
            View Ledger
          </Link>
        </div>
      </div>

      {/* Dealer Info & Balance */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="font-medium text-slate-900 mb-4">Dealer Info</h3>
          <dl className="space-y-2 text-sm">
            <div><dt className="text-slate-500">Phone</dt><dd className="font-medium">{dealer.phone ?? "—"}</dd></div>
            <div><dt className="text-slate-500">WhatsApp</dt><dd className="font-medium">{dealer.whatsapp ?? "—"}</dd></div>
            <div><dt className="text-slate-500">Address</dt><dd className="font-medium">{dealer.address ?? "—"}</dd></div>
            <div><dt className="text-slate-500">City</dt><dd className="font-medium">{dealer.city ?? "—"}</dd></div>
            {dealer.notes && (
              <div><dt className="text-slate-500">Notes</dt><dd className="font-medium">{dealer.notes}</dd></div>
            )}
          </dl>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="font-medium text-slate-900 mb-4">Dealer Balance</h3>
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-600">Credit Limit</span>
              <span className="font-medium">{dealer.creditLimit != null ? formatCurrency(dealer.creditLimit) : "Unlimited"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Outstanding</span>
              <span className={`font-semibold ${dealer.balance > 0 ? "text-amber-600" : "text-slate-800"}`}>
                {formatCurrency(dealer.balance)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Dealer Transaction History */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
          <h3 className="font-medium text-slate-900">Dealer Sales History</h3>
          <span className="text-xs text-slate-500">Date | Invoice | Phones | Amount | Paid | Due</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 font-medium text-slate-600">Date</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Invoice</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Phones Sold</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Amount</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Paid</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Due</th>
              </tr>
            </thead>
            <tbody>
              {dealer.sales.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    No sales yet
                  </td>
                </tr>
              ) : (
                dealer.sales.slice(0, 20).map((s) => (
                  <tr key={s.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                    <td className="px-4 py-3 text-slate-600">{formatDate(s.date)}</td>
                    <td className="px-4 py-3">
                      <Link href={`/sales/${s.id}`} className="font-medium text-slate-800 hover:underline">
                        {s.invoiceNo}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-right">{phonesSold(s)}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(s.totalAmount)}</td>
                    <td className="px-4 py-3 text-right text-emerald-600">{formatCurrency(s.paidAmount)}</td>
                    <td className="px-4 py-3 text-right text-amber-600">{formatCurrency(s.dueAmount)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dealer Outstanding Ledger */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
          <h3 className="font-medium text-slate-900">Dealer Outstanding Ledger</h3>
          <Link href={`/dealers/${dealer.id}/ledger`} className="text-sm text-slate-600 hover:underline">
            View full ledger →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 font-medium text-slate-600">Date</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Description</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Debit</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Credit</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Balance</th>
              </tr>
            </thead>
            <tbody>
              {dealer.ledgerEntries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                    No ledger entries yet
                  </td>
                </tr>
              ) : (
                dealer.ledgerEntries.slice(-15).map((e) => (
                  <tr key={e.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                    <td className="px-4 py-3 text-slate-600">{formatDate(e.createdAt)}</td>
                    <td className="px-4 py-3">{e.description ?? "—"}</td>
                    <td className="px-4 py-3 text-right">{e.debit > 0 ? formatCurrency(e.debit) : "—"}</td>
                    <td className="px-4 py-3 text-right">{e.credit > 0 ? formatCurrency(e.credit) : "—"}</td>
                    <td className="px-4 py-3 text-right font-medium">{formatCurrency(e.balance)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dealer Payment History */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50">
          <h3 className="font-medium text-slate-900">Dealer Payment History</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 font-medium text-slate-600">Date</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Description</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Amount</th>
              </tr>
            </thead>
            <tbody>
              {dealer.paymentHistory.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-4 py-12 text-center text-slate-500">
                    No payments yet
                  </td>
                </tr>
              ) : (
                dealer.paymentHistory.map((p) => (
                  <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                    <td className="px-4 py-3 text-slate-600">{formatDate(p.createdAt)}</td>
                    <td className="px-4 py-3">{p.description ?? "—"}</td>
                    <td className="px-4 py-3 text-right text-emerald-600">{formatCurrency(p.credit)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dealer Returns */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50">
          <h3 className="font-medium text-slate-900">Dealer Returns</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 font-medium text-slate-600">Date</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">IMEI</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Reason</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Resolution</th>
              </tr>
            </thead>
            <tbody>
              {dealer.dealerReturns.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-slate-500">
                    No returns yet
                  </td>
                </tr>
              ) : (
                dealer.dealerReturns.map((r) => (
                  <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                    <td className="px-4 py-3 text-slate-600">{formatDate(r.date)}</td>
                    <td className="px-4 py-3 font-mono">{r.imei}</td>
                    <td className="px-4 py-3">{r.reason}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex px-2 py-0.5 rounded text-xs bg-amber-100 text-amber-800">
                        {r.resolution}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
