"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type WarrantyRow = {
  id: number;
  imei: string | null;
  variant: { sku: string; product: { name: string } };
  customer: string;
  saleDate: string | null;
  warrantyExpiry: string | null;
  daysRemaining: number | null;
  status: string;
};

function formatDate(s: string | null): string {
  if (!s) return "—";
  try {
    return new Date(s).toLocaleDateString("en-CA", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "—";
  }
}

export default function WarrantyReportPage() {
  const [rows, setRows] = useState<WarrantyRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/reports/warranty")
      .then((r) => r.json())
      .then((data) => setRows(Array.isArray(data) ? data : []))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <Link href="/reports" className="text-sm font-medium text-slate-500 hover:text-slate-700 mb-1 inline-block">
            ← Reports
          </Link>
          <h2 className="text-lg font-semibold text-slate-900">Warranty Report</h2>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-4 py-3 font-medium text-slate-600">IMEI</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Variant</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Customer</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Sale Date</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Warranty Expiry</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Days Remaining</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                  Loading…
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                  No sold items with warranty data.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                  <td className="px-4 py-3 font-mono text-slate-800">{r.imei ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {r.variant?.product?.name ?? "—"} ({r.variant?.sku ?? "—"})
                  </td>
                  <td className="px-4 py-3 text-slate-600">{r.customer}</td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(r.saleDate)}</td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(r.warrantyExpiry)}</td>
                  <td className="px-4 py-3 text-right">
                    {r.daysRemaining !== null ? (
                      <span
                        className={
                          r.daysRemaining >= 0 ? "text-emerald-700 font-medium" : "text-rose-600"
                        }
                      >
                        {r.daysRemaining}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                        r.status === "Active"
                          ? "bg-emerald-100 text-emerald-800"
                          : r.status === "Expired"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {r.status}
                    </span>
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
