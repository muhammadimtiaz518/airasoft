"use client";

import React from "react";

type Customer = {
  id: number;
  name: string;
  type?: string;
  balance?: number;
};

type Props = {
  customers: Customer[];
  selectedId: string;
  onSelect: (id: string) => void;
  formatCurrency: (n: number) => string;
};

export function POSCustomer({
  customers,
  selectedId,
  onSelect,
  formatCurrency,
}: Props) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <label className="block text-xs font-medium text-slate-600 mb-2">
        Customer Selection
      </label>
      <select
        value={selectedId}
        onChange={(e) => onSelect(e.target.value)}
        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-slate-200"
      >
        <option value="">Select customer</option>
        {customers.map((c) => (
          <option key={c.id} value={String(c.id)}>
            {c.name}
            {c.balance != null && c.balance > 0
              ? ` (Due: ${formatCurrency(c.balance)})`
              : ""}
          </option>
        ))}
      </select>
    </div>
  );
}
