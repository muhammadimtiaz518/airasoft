"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type Dealer = {
  id: number;
  name: string;
  shopName?: string | null;
  phone?: string | null;
  address?: string | null;
  creditLimit?: number | null;
  balance: number;
  status?: string;
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

export default function DealersPage() {
  const [dealers, setDealers] = useState<Dealer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    setLoading(true);
    const params = search ? `?q=${encodeURIComponent(search)}` : "";
    fetch(`/api/dealers${params}`, { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setDealers(Array.isArray(data) ? data : []))
      .catch(() => setDealers([]))
      .finally(() => setLoading(false));
  }, [search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <h2 className="text-lg font-semibold text-slate-900">Dealers</h2>
        <div className="flex items-center gap-2">
          <Link
            href="/dealers/new"
            className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800"
          >
            New Dealer
          </Link>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, shop, phone"
            className="px-4 py-2 text-sm rounded-lg border border-slate-200 w-64"
          />
          <Link
            href="/dealer-payments"
            className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
          >
            Record Payment
          </Link>
          <Link
            href="/pos"
            className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800"
          >
            POS — New Sale
          </Link>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-4 py-3 font-medium text-slate-600">Dealer Name</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Shop Name</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Phone</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Credit Limit</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Current Balance</th>
              <th className="text-center px-4 py-3 font-medium text-slate-600">Status</th>
              <th className="w-32" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                  Loading…
                </td>
              </tr>
            ) : dealers.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                  No dealers. Create one during POS checkout by clicking &quot;Dealer&quot; and typing a name.
                </td>
              </tr>
            ) : (
              dealers.map((d) => (
                <tr key={d.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                  <td className="px-4 py-3 text-slate-800 font-medium">
                    <Link href={`/dealers/${d.id}`} className="hover:underline">
                      {d.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{d.shopName ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-600">{d.phone ?? "—"}</td>
                  <td className="px-4 py-3 text-right text-slate-600">
                    {d.creditLimit != null ? formatCurrency(d.creditLimit) : "Unlimited"}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-semibold ${
                      d.balance > 0 ? "text-amber-600" : "text-slate-600"
                    }`}
                  >
                    {formatCurrency(d.balance)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                        d.status === "BLOCKED" ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {d.status ?? "ACTIVE"}
                    </span>
                  </td>
                  <td className="px-4 py-3 flex gap-3">
                    <Link
                      href={`/dealer-payments?dealerId=${d.id}`}
                      className="text-sm font-medium text-emerald-600 hover:text-emerald-700"
                    >
                      Pay
                    </Link>
                    <Link
                      href={`/dealers/${d.id}/ledger`}
                      className="text-sm font-medium text-slate-700 hover:text-slate-900"
                    >
                      Ledger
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
