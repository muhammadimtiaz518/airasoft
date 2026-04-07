"use client";

import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { isKeyboardEventFromEditableField } from "@/lib/keyboard-target";

const IMEI_REGEX = /^[0-9]{15}$/;

type SearchResult = {
  imei: Array<{
    id: number;
    imei: string | null;
    product: string;
    status: string;
    purchasePrice: number;
    salePrice: number | null;
  }>;
  usedPhones?: Array<{
    id: number;
    imei: string;
    product: string;
    status: string;
  }>;
  invoices: Array<{
    id: number;
    invoiceNo: string;
    customer: string;
    amount: number;
    date: string;
  }>;
  customers: Array<{
    id: number;
    name: string;
    phone: string | null;
    balance: number;
  }>;
  dealers: Array<{
    id: number;
    name: string;
    shopName: string | null;
    phone: string | null;
    balance: number;
  }>;
  products: Array<{
    id: number;
    variantId: number;
    name: string;
    stock: number;
    avgCost: number;
  }>;
  suppliers: Array<{
    id: string;
    name: string;
  }>;
  exactMatch?: {
    type: string;
    href: string;
    imei?: string;
    variantId?: number;
    productId?: number;
    brand?: string;
    model?: string;
  } | null;
};

const DEBOUNCE_MS = 300;
const IMEI_DEBOUNCE_MS = 50;

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

function formatDate(d: string): string {
  try {
    const date = new Date(d);
    return date.toLocaleDateString("en-PK", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return d;
  }
}

export default function GlobalSearch({
  isOpen,
  onClose,
  inputRef,
  pathname = "",
}: {
  isOpen: boolean;
  onClose: () => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  pathname?: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const isImeiInput = IMEI_REGEX.test(query.trim());
  const minChars = isImeiInput ? 15 : 2;
  const debounceMs = isImeiInput ? IMEI_DEBOUNCE_MS : DEBOUNCE_MS;

  const fetchResults = useCallback(async (q: string) => {
    const trimmed = q.trim();
    const imeiCheck = IMEI_REGEX.test(trimmed);
    const min = imeiCheck ? 15 : 2;
    if (!trimmed || trimmed.length < min) {
      setResults(null);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/search/global?q=${encodeURIComponent(trimmed)}`, {
        credentials: "include",
      });
      const data = await res.json();
      setResults(data);
      setSelectedIndex(0);
    } catch {
      setResults(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!query.trim()) {
      setResults(null);
      setLoading(false);
      return;
    }
    if (query.trim().length < minChars) {
      setResults(null);
      return;
    }
    debounceRef.current = setTimeout(() => {
      fetchResults(query.trim());
    }, debounceMs);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, fetchResults, minChars, debounceMs]);

  const flatResults = useMemo((): { type: string; href: string; label: string; sublabel?: string }[] => {
    const out: { type: string; href: string; label: string; sublabel?: string }[] = [];
    if (!results) return out;
    results.imei.forEach((r) =>
      out.push({
        type: "IMEI",
        href: `/inventory?imei=${encodeURIComponent(r.imei ?? "")}`,
        label: `${r.imei ?? ""} — ${r.product}`,
        sublabel: `${r.status} · Cost: ${formatCurrency(r.purchasePrice)}`,
      })
    );
    (results.usedPhones ?? []).forEach((r) =>
      out.push({
        type: "Used",
        href: `/used-phones?imei=${encodeURIComponent(r.imei)}`,
        label: `${r.imei} — ${r.product}`,
        sublabel: r.status,
      })
    );
    results.invoices.forEach((r) =>
      out.push({
        type: "Invoice",
        href: `/sales/${r.id}`,
        label: `${r.invoiceNo} — ${r.customer}`,
        sublabel: `${formatCurrency(r.amount)} · ${formatDate(r.date)}`,
      })
    );
    results.customers.forEach((r) =>
      out.push({
        type: "Customer",
        href: `/customers/${r.id}/ledger`,
        label: `${r.name}${r.phone ? ` — ${r.phone}` : ""}`,
        sublabel: `Balance: ${formatCurrency(r.balance)}`,
      })
    );
    results.dealers.forEach((r) =>
      out.push({
        type: "Dealer",
        href: `/dealers/${r.id}/ledger`,
        label: `${r.name}${r.shopName ? ` (${r.shopName})` : ""}`,
        sublabel: `Balance: ${formatCurrency(r.balance)}`,
      })
    );
    results.products.forEach((r) =>
      out.push({
        type: "Product",
        href: `/products/${r.id}/variants`,
        label: r.name,
        sublabel: `Stock: ${r.stock} · Avg: ${formatCurrency(r.avgCost)}`,
      })
    );
    results.suppliers.forEach((r) =>
      out.push({
        type: "Supplier",
        href: `/suppliers/${r.id}`,
        label: r.name,
      })
    );
    return out;
  }, [results]);

  const handleSelect = useCallback(
    (href: string) => {
      onClose();
      setQuery("");
      setResults(null);
      const h = href.trim();
      if (h.startsWith("http://") || h.startsWith("https://")) {
        try {
          const u = new URL(h);
          if (typeof window !== "undefined" && u.origin === window.location.origin) {
            router.push(`${u.pathname}${u.search}${u.hash}`);
            return;
          }
        } catch {
          return;
        }
        return;
      }
      router.push(h.startsWith("/") ? h : `/${h}`);
    },
    [onClose, router]
  );

  // Auto-action: exact match in POS or Audit mode
  useEffect(() => {
    const exact = results?.exactMatch;
    if (!exact || !query.trim()) return;

    const onPos = pathname === "/pos";
    const onAudit = pathname?.startsWith("/stock-audit/");

    if (onPos && exact.type === "imei" && exact.imei) {
      window.dispatchEvent(new CustomEvent("pos-add-imei", { detail: { imei: exact.imei } }));
      onClose();
      setQuery("");
      setResults(null);
      return;
    }

    if (onAudit && (exact.type === "imei" || exact.type === "used_imei") && exact.imei) {
      window.dispatchEvent(
        new CustomEvent("audit-scan-imei", {
          detail: {
            imei: exact.imei,
            variantId: exact.variantId,
            productId: exact.productId,
            brand: exact.brand,
            model: exact.model,
          },
        })
      );
      onClose();
      setQuery("");
      setResults(null);
      return;
    }

    // Default: navigate to href (invoice, used_imei, or when not in POS/Audit)
    handleSelect(exact.href);
  }, [results?.exactMatch, query, pathname, onClose, handleSelect]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      const t = e.target;
      if (
        isKeyboardEventFromEditableField(e) &&
        t instanceof HTMLElement &&
        !t.closest("[data-global-search]")
      ) {
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((i) => Math.min(i + 1, flatResults.length - 1));
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((i) => Math.max(i - 1, 0));
        return;
      }
      if (e.key === "Enter" && flatResults[selectedIndex]) {
        e.preventDefault();
        handleSelect(flatResults[selectedIndex].href);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose, flatResults, selectedIndex, handleSelect]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [flatResults.length]);

  if (!isOpen) return null;

  return (
    <div ref={containerRef} className="relative w-full max-w-xl">
      <input
        ref={inputRef as React.RefObject<HTMLInputElement>}
        type="search"
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search or Scan IMEI, Model, Invoice..."
        className="w-full px-4 py-2.5 text-sm rounded-lg border-2 border-slate-200 bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-300 focus:border-slate-400"
      />
      {query.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 rounded-xl border border-slate-200 bg-white shadow-xl z-[100] max-h-[70vh] overflow-y-auto">
          {query.trim().length < minChars ? (
            <div className="px-4 py-3 text-sm text-slate-500">
              {minChars === 15 ? "Scan or type 15-digit IMEI..." : `Type at least ${minChars} characters...`}
            </div>
          ) : loading ? (
            <div className="px-4 py-6 text-sm text-slate-500 text-center">Searching…</div>
          ) : flatResults.length === 0 ? (
            <div className="px-4 py-6 text-sm text-slate-500 text-center">No results found</div>
          ) : (
            <div className="py-2">
              <div className="px-3 py-1.5 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Search Results
              </div>
              {flatResults.map((r, idx) => (
                <button
                  key={`${r.type}-${r.href}-${idx}`}
                  type="button"
                  onClick={() => handleSelect(r.href)}
                  className={`w-full text-left px-4 py-2.5 flex flex-col gap-0.5 transition-colors ${
                    idx === selectedIndex ? "bg-slate-100" : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-500 w-16 shrink-0">{r.type}</span>
                    <span className="text-sm font-medium text-slate-900 truncate">{r.label}</span>
                  </div>
                  {r.sublabel && (
                    <div className="text-xs text-slate-500 pl-[4.5rem] truncate">{r.sublabel}</div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
