"use client";

import React, { useState, useEffect, useCallback } from "react";

type CustomerOption = {
  id: number;
  name: string;
  shopName?: string | null;
  balance?: number;
  type?: string;
  phone?: string | null;
};

type Props = {
  customerType: "walk-in" | "customer" | "dealer";
  onTypeChange: (t: "walk-in" | "customer" | "dealer") => void;
  customerId: string;
  onCustomerChange: (id: string) => void;
  dealerId?: string;
  onDealerChange?: (id: string) => void;
  formatCurrency: (n: number) => string;
  luckyDrawActive?: boolean;
  walkInPhone?: string;
  onWalkInPhoneChange?: (v: string) => void;
  walkInName?: string;
  onWalkInNameChange?: (v: string) => void;
  /** When campaign active and customer/dealer selected, phone for Lucky Draw (override if customer has none) */
  customerPhoneOverride?: string;
  onCustomerPhoneOverrideChange?: (v: string) => void;
};

export function Customer({
  customerType,
  onTypeChange,
  customerId,
  onCustomerChange,
  dealerId = "",
  onDealerChange = () => {},
  formatCurrency,
  luckyDrawActive = false,
  walkInPhone = "",
  onWalkInPhoneChange,
  walkInName = "",
  onWalkInNameChange,
  customerPhoneOverride = "",
  onCustomerPhoneOverrideChange,
}: Props) {
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      if (customerType === "dealer") {
        const params = search ? `?q=${encodeURIComponent(search)}` : "";
        const res = await fetch(`/api/dealers${params}`, { credentials: "include" });
        const data = await res.json();
        setCustomers(Array.isArray(data) ? data : []);
      } else {
        const url = search
          ? `/api/customers/search?q=${encodeURIComponent(search)}`
          : "/api/customers";
        const res = await fetch(url, { credentials: "include" });
        const data = await res.json();
        setCustomers(Array.isArray(data) ? data : []);
      }
    } catch {
      setCustomers([]);
    } finally {
      setLoading(false);
    }
  }, [search, customerType]);

  useEffect(() => {
    if (customerType === "dealer" || customerType === "customer") {
      fetchCustomers();
    }
  }, [customerType, fetchCustomers]);

  const selectedId = customerType === "dealer" ? dealerId : customerId;
  const list = customerType === "dealer" ? customers : customers.filter((c) => c.type !== "DEALER");
  const selectedCustomer = list.find((c) => String(c.id) === selectedId);

  useEffect(() => {
    if (luckyDrawActive && selectedCustomer && onCustomerPhoneOverrideChange) {
      onCustomerPhoneOverrideChange(selectedCustomer.phone?.trim() || "");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only sync when selection changes
  }, [luckyDrawActive, selectedId, selectedCustomer?.id, selectedCustomer?.phone]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
      <h3 className="font-medium text-slate-700">Customer</h3>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => { onTypeChange("walk-in"); onCustomerChange(""); onDealerChange(""); }}
          className={`px-3 py-1.5 text-sm rounded-lg ${
            customerType === "walk-in"
              ? "bg-slate-900 text-white"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
          }`}
        >
          Walk-in
        </button>
        <button
          type="button"
          onClick={() => { onTypeChange("customer"); onDealerChange(""); }}
          className={`px-3 py-1.5 text-sm rounded-lg ${
            customerType === "customer"
              ? "bg-slate-900 text-white"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
          }`}
        >
          Search Customer
        </button>
        <button
          type="button"
          onClick={() => { onTypeChange("dealer"); onCustomerChange(""); }}
          className={`px-3 py-1.5 text-sm rounded-lg ${
            customerType === "dealer"
              ? "bg-slate-900 text-white"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
          }`}
        >
          Dealer
        </button>
      </div>
      {customerType === "walk-in" && luckyDrawActive && (
        <div className="space-y-2">
          <input
            type="text"
            inputMode="tel"
            autoComplete="tel"
            placeholder="Customer phone (required for Lucky Draw)"
            value={walkInPhone}
            onChange={(e) => onWalkInPhoneChange?.(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
          />
          <input
            type="text"
            placeholder="Customer name (optional)"
            value={walkInName}
            onChange={(e) => onWalkInNameChange?.(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
          />
        </div>
      )}
      {(customerType === "dealer" || customerType === "customer") && (
        <>
          {luckyDrawActive && (
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">Phone (required for Lucky Draw)</label>
              <input
                type="text"
                inputMode="tel"
                autoComplete="tel"
                placeholder="Customer phone"
                value={selectedCustomer ? (customerPhoneOverride || selectedCustomer.phone || "") : customerPhoneOverride}
                onChange={(e) => onCustomerPhoneOverrideChange?.(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
              />
            </div>
          )}
          <input
            type="text"
            placeholder={customerType === "dealer" ? "Search dealer..." : "Search customer..."}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
          />
          <select
            value={selectedId}
            onChange={(e) => {
              const v = e.target.value;
              if (customerType === "dealer") onDealerChange(v);
              else onCustomerChange(v);
            }}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
          >
            <option value="">Select {customerType === "dealer" ? "dealer" : "customer"}</option>
            {list
              .map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                  {c.shopName ? ` (${c.shopName})` : ""}
                  {c.balance != null && c.balance > 0 ? ` — Due: ${formatCurrency(c.balance)}` : ""}
                </option>
              ))}
            {customers.length === 0 && !loading && search && (
              <option value="" disabled>No results</option>
            )}
          </select>
        </>
      )}
    </div>
  );
}
