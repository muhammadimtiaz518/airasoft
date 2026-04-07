"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type ImeiHistoryRow = {
  id: number;
  saleId: number;
  invoiceNo: string;
  imei: string;
  variant: string;
  salePrice: number;
  warrantyStatus: string;
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

export default function CustomerImeiHistoryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [customer, setCustomer] = useState<{ id: number; name: string } | null>(null);
  const [rows, setRows] = useState<ImeiHistoryRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    params.then((p) => {
      const id = p.id;
      Promise.all([
        fetch(`/api/customers`).then((r) => r.json()),
        fetch(`/api/customers/${id}/imei-history`).then((r) => r.json()),
      ])
        .then(([customers, history]) => {
          if (!cancelled) {
            const c = Array.isArray(customers)
              ? customers.find((x: { id: number }) => String(x.id) === id)
              : null;
            setCustomer(c ?? { id: Number(id), name: "Customer" });
            setRows(Array.isArray(history) ? history : []);
          }
        })
        .catch(() => {
          if (!cancelled) setRows([]);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    });
    return () => {
      cancelled = true;
    };
  }, [params]);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/customers"
          className="text-sm font-medium text-slate-500 hover:text-slate-700 mb-1 inline-block"
        >
          ← Customers
        </Link>
        <h2 className="text-lg font-semibold text-slate-900">
          IMEI History — {customer?.name ?? "Customer"}
        </h2>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-4 py-3 font-medium text-slate-600">Invoice</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">IMEI</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Variant</th>
              <th className="text-right px-4 py-3 font-medium text-slate-600">Sale Price</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Warranty Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                  Loading…
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                  No IMEI purchases found for this customer.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                  <td className="px-4 py-3">
                    <Link
                      href={`/sales/${r.saleId}`}
                      className="text-slate-800 font-medium hover:text-slate-900"
                    >
                      {r.invoiceNo}
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-600">{r.imei}</td>
                  <td className="px-4 py-3 text-slate-600">{r.variant}</td>
                  <td className="px-4 py-3 text-right text-slate-800">
                    {formatCurrency(r.salePrice)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                        r.warrantyStatus === "Active"
                          ? "bg-emerald-100 text-emerald-800"
                          : r.warrantyStatus === "Expired"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {r.warrantyStatus}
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
