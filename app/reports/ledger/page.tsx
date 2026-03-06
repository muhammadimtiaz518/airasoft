"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type LedgerEntry = {
  id: number;
  entityType: string;
  entityId: string;
  date: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
  referenceType: string | null;
};

type Customer = { id: number; name: string; type?: string };
type Supplier = { id: string; name: string };

function formatDate(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleDateString("en-CA", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function getEntityName(
  entityType: string,
  entityId: string,
  customers: Customer[],
  suppliers: Supplier[]
): string {
  if (entityType === "CUSTOMER" || entityType === "DEALER") {
    const c = customers.find((x) => String(x.id) === entityId);
    return c?.name ?? `#${entityId}`;
  }
  if (entityType === "SUPPLIER") {
    const s = suppliers.find((x) => x.id === entityId);
    return s?.name ?? `#${entityId}`;
  }
  return entityId;
}

export default function LedgerReportPage() {
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [entityType, setEntityType] = useState("");
  const [entityId, setEntityId] = useState("");
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [custRes, supRes] = await Promise.all([
        fetch("/api/customers"),
        fetch("/api/suppliers"),
      ]);
      const custData = await custRes.json();
      const supData = await supRes.json();
      setCustomers(Array.isArray(custData) ? custData : []);
      setSuppliers(Array.isArray(supData) ? supData : []);

      const params = new URLSearchParams();
      if (entityType) params.set("entityType", entityType);
      if (entityId) params.set("entityId", entityId);
      if (filterFrom) params.set("from", filterFrom);
      if (filterTo) params.set("to", filterTo);

      const res = await fetch(`/api/reports/ledger?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setEntries(data.entries ?? []);
    } catch {
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [entityType, entityId, filterFrom, filterTo]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const dealers = customers.filter((c) => c.type === "DEALER");
  const regularCustomers = customers.filter((c) => c.type !== "DEALER");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/reports" className="text-slate-500 hover:text-slate-700">
            ← Reports
          </Link>
          <h2 className="text-lg font-semibold text-slate-900">Global Ledger</h2>
        </div>
      </div>

      <div className="flex flex-wrap gap-4 items-end rounded-lg border border-slate-200 bg-slate-50/50 p-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Entity Type</label>
          <select
            value={entityType}
            onChange={(e) => {
              setEntityType(e.target.value);
              setEntityId("");
            }}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200"
          >
            <option value="">All</option>
            <option value="CUSTOMER">Customer</option>
            <option value="DEALER">Dealer</option>
            <option value="SUPPLIER">Supplier</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Entity</label>
          <select
            value={entityId}
            onChange={(e) => setEntityId(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 min-w-[180px]"
          >
            <option value="">All</option>
            {entityType === "CUSTOMER" &&
              regularCustomers.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            {entityType === "DEALER" &&
              dealers.map((d) => (
                <option key={d.id} value={String(d.id)}>
                  {d.name}
                </option>
              ))}
            {entityType === "SUPPLIER" &&
              suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">From</label>
          <input
            type="date"
            value={filterFrom}
            onChange={(e) => setFilterFrom(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">To</label>
          <input
            type="date"
            value={filterTo}
            onChange={(e) => setFilterTo(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setEntityType("");
            setEntityId("");
            setFilterFrom("");
            setFilterTo("");
          }}
          className="px-3 py-2 text-sm rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
        >
          Clear
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto max-h-[calc(100vh-320px)]">
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10 bg-slate-50 border-b-2 border-slate-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Date</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Entity</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Description</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Debit</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Credit</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Balance</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    Loading…
                  </td>
                </tr>
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    No ledger entries. Filters: Customer, Dealer, Supplier, Date range.
                  </td>
                </tr>
              ) : (
                entries.map((e) => (
                  <tr key={`${e.entityType}-${e.entityId}-${e.id}`} className="border-b border-slate-100 hover:bg-slate-50/50">
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {formatDate(e.date)}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={
                          e.entityType === "SUPPLIER"
                            ? `/suppliers/${e.entityId}/ledger`
                            : e.entityType === "DEALER"
                            ? `/dealers/${e.entityId}/ledger`
                            : `/customers/${e.entityId}/ledger`
                        }
                        className="text-slate-800 hover:underline font-medium"
                      >
                        {getEntityName(e.entityType, e.entityId, customers, suppliers)}
                      </Link>
                      <span className="ml-1 text-xs text-slate-500">({e.entityType})</span>
                    </td>
                    <td className="px-4 py-3 text-slate-800">{e.description}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {e.debit > 0 ? (
                        <span className="text-amber-600 font-medium">{formatCurrency(e.debit)}</span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {e.credit > 0 ? (
                        <span className="text-emerald-600 font-medium">{formatCurrency(e.credit)}</span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-800 whitespace-nowrap">
                      {formatCurrency(e.balance)}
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
