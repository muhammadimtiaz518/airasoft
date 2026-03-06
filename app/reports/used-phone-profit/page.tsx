"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type SoldPhone = {
  id: number;
  imei1: string;
  brand: string;
  model: string;
  purchasePrice: number;
  salePrice: number | null;
  profit: number | null;
  soldAt: string | null;
  seller?: { name: string } | null;
  customer?: { name: string } | null;
};

const inputBase = "px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white";

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function UsedPhoneProfitReportPage() {
  const [phones, setPhones] = useState<SoldPhone[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const params = new URLSearchParams();
    params.set("status", "SOLD");
    if (search) params.set("q", search);
    setLoading(true);
    fetch(`/api/used-phones?${params}`, { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setPhones(Array.isArray(data) ? data : []))
      .catch(() => setPhones([]))
      .finally(() => setLoading(false));
  }, [search]);

  const totalProfit = phones.reduce((s, p) => s + (p.profit ?? 0), 0);
  const totalPurchase = phones.reduce((s, p) => s + p.purchasePrice, 0);
  const totalSale = phones.reduce((s, p) => s + (p.salePrice ?? 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/used-phones" className="text-slate-500 hover:text-slate-700">
            ← Used Phones
          </Link>
          <h2 className="text-lg font-semibold text-slate-900">Used Phone Profit Report</h2>
        </div>
        <input
          type="search"
          placeholder="Search IMEI, model, customer..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={inputBase}
          style={{ minWidth: 220 }}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Total Purchase</p>
          <p className="text-xl font-semibold text-slate-900">{formatCurrency(totalPurchase)}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Total Sale</p>
          <p className="text-xl font-semibold text-slate-900">{formatCurrency(totalSale)}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-sm text-slate-500">Total Profit</p>
          <p className="text-xl font-semibold text-emerald-600">{formatCurrency(totalProfit)}</p>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-slate-700">IMEI</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Model</th>
                <th className="text-right px-4 py-3 font-medium text-slate-700">Purchase Price</th>
                <th className="text-right px-4 py-3 font-medium text-slate-700">Sale Price</th>
                <th className="text-right px-4 py-3 font-medium text-slate-700">Profit</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Customer</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Date</th>
              </tr>
            </thead>
            <tbody>
              {phones.map((p) => (
                <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                  <td className="px-4 py-3 font-mono text-slate-800">{p.imei1}</td>
                  <td className="px-4 py-3">
                    {p.brand} {p.model}
                  </td>
                  <td className="px-4 py-3 text-right">{formatCurrency(p.purchasePrice)}</td>
                  <td className="px-4 py-3 text-right">{formatCurrency(p.salePrice ?? 0)}</td>
                  <td className="px-4 py-3 text-right">
                    <span className={p.profit != null && p.profit >= 0 ? "text-emerald-600 font-medium" : "text-rose-600"}>
                      {formatCurrency(p.profit ?? 0)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {p.seller?.name ?? p.customer?.name ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {p.soldAt ? new Date(p.soldAt).toLocaleDateString() : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {phones.length === 0 && !loading && (
          <div className="p-8 text-center text-slate-500">No sold used phones</div>
        )}
      </div>
    </div>
  );
}
