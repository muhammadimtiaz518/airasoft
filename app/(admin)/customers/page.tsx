"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type Customer = {
  id: number;
  name: string;
  phone?: string | null;
  address?: string | null;
  creditLimit?: number | null;
  type?: string;
  _count?: { sales: number };
};

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editField, setEditField] = useState<"phone" | "creditLimit" | null>(null);
  const [editPhone, setEditPhone] = useState("");
  const [editCreditLimit, setEditCreditLimit] = useState("");

  const fetchCustomers = () => {
    fetch("/api/customers")
      .then((r) => r.json())
      .then((data) => setCustomers(Array.isArray(data) ? data : []))
      .catch(() => setCustomers([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setLoading(true);
    fetchCustomers();
  }, []);

  const handleSave = async (id: number, field: "phone" | "creditLimit") => {
    const body: { phone?: string | null; creditLimit?: number | null } = {};
    if (field === "phone") body.phone = editPhone.trim() || null;
    if (field === "creditLimit")
      body.creditLimit =
        editCreditLimit.trim() === "" ? null : parseFloat(editCreditLimit) || null;
    const res = await fetch(`/api/customers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      setEditingId(null);
      setEditField(null);
      fetchCustomers();
    }
  };

  return (
    <div className="space-y-4 md:space-y-6 w-full max-w-full min-w-0">
      <div className="flex flex-col gap-2 md:flex-row md:justify-between md:items-center">
        <h2 className="text-lg font-semibold text-slate-900">Customers</h2>
      </div>

      <div className="md:hidden flex flex-col gap-3">
        {loading ? (
          <p className="text-sm text-slate-500 py-8 text-center">Loading…</p>
        ) : customers.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">No customers.</p>
        ) : (
          customers.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3"
            >
              <div className="flex justify-between items-start gap-2">
                <p className="font-semibold text-slate-900">{c.name}</p>
                <span
                  className={`inline-flex px-2 py-0.5 rounded text-xs font-medium shrink-0 ${
                    c.type === "DEALER"
                      ? "bg-blue-100 text-blue-800"
                      : c.type === "REGULAR"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {c.type ?? "WALK_IN"}
                </span>
              </div>
              <p className="text-sm text-slate-600">Phone: {c.phone ?? "—"}</p>
              <p className="text-sm text-slate-600">
                Credit:{" "}
                {c.creditLimit != null ? c.creditLimit.toFixed(2) : "Unlimited"} · Purchases:{" "}
                {c._count?.sales ?? 0}
              </p>
              <div className="flex flex-col gap-2 pt-1">
                <Link
                  href={`/customers/${c.id}/imei-history`}
                  className="flex min-h-[44px] items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800"
                >
                  IMEI History
                </Link>
                {(c.type === "REGULAR" || c.type === "DEALER") && (
                  <Link
                    href={`/customers/${c.id}/ledger`}
                    className="flex min-h-[44px] items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-sm font-medium text-amber-800"
                  >
                    Ledger
                  </Link>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Edit phone or credit limit on a larger screen or open the full table view (tablet/desktop).
              </p>
            </div>
          ))
        )}
      </div>

      <div className="hidden md:block rounded-xl border border-slate-200 bg-white shadow-sm overflow-x-auto">
        <table className="w-full text-sm min-w-[720px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-4 py-3 font-medium text-slate-600">Name</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Phone</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Type</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Credit Limit</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Total Purchases</th>
              <th className="w-32" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                  Loading…
                </td>
              </tr>
            ) : customers.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                  No customers.
                </td>
              </tr>
            ) : (
              customers.map((c) => (
                <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                  <td className="px-4 py-3 text-slate-800 font-medium">{c.name}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {editingId === c.id && editField === "phone" ? (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          inputMode="tel"
                          autoComplete="tel"
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          placeholder="Phone for WhatsApp"
                          className="px-2 py-1 text-sm border rounded w-32"
                          autoFocus
                        />
                        <button
                          onClick={() => handleSave(c.id, "phone")}
                          className="text-sm text-emerald-600 hover:text-emerald-700"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setEditField(null)}
                          className="text-sm text-slate-500"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <span
                        onClick={() => {
                          setEditingId(c.id);
                          setEditField("phone");
                          setEditPhone(c.phone ?? "");
                        }}
                        className="cursor-pointer hover:text-slate-800"
                      >
                        {c.phone ?? "— (click to add)"}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                        c.type === "DEALER"
                          ? "bg-blue-100 text-blue-800"
                          : c.type === "REGULAR"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {c.type ?? "WALK_IN"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {editingId === c.id && editField === "creditLimit" ? (
                      <div className="flex gap-2">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={editCreditLimit}
                          onChange={(e) => setEditCreditLimit(e.target.value)}
                          placeholder="Unlimited"
                          className="px-2 py-1 text-sm border rounded w-24"
                          autoFocus
                        />
                        <button
                          onClick={() => handleSave(c.id, "creditLimit")}
                          className="text-sm text-emerald-600 hover:text-emerald-700"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setEditField(null)}
                          className="text-sm text-slate-500"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <span
                        onClick={() => {
                          setEditingId(c.id);
                          setEditField("creditLimit");
                          setEditCreditLimit(
                            c.creditLimit != null ? String(c.creditLimit) : ""
                          );
                        }}
                        className="cursor-pointer hover:text-slate-800"
                      >
                        {c.creditLimit != null
                          ? c.creditLimit.toFixed(2)
                          : "Unlimited"}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{c._count?.sales ?? 0}</td>
                  <td className="px-4 py-3 flex gap-3">
                    <Link
                      href={`/customers/${c.id}/imei-history`}
                      className="text-sm font-medium text-slate-700 hover:text-slate-900"
                    >
                      IMEI History
                    </Link>
                    {(c.type === "REGULAR" || c.type === "DEALER") && (
                      <Link
                        href={`/customers/${c.id}/ledger`}
                        className="text-sm font-medium text-amber-600 hover:text-amber-700"
                      >
                        Ledger
                      </Link>
                    )}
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
