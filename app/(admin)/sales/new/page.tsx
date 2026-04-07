"use client";

/**
 * Airasoft Sale Invoice – Professional desktop wholesale billing layout.
 * 3-section: Header | Product Entry Bar | Main (Table + Summary + Actions).
 */

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Variant = {
  id: number;
  sku: string;
  defaultSalePrice: number;
  dealerPrice?: number | null;
  vipDealerPrice?: number | null;
  product: { name: string; trackIMEI: boolean };
};

type SearchResult = {
  type: "imei" | "phone" | "accessory";
  item: {
    variantId?: number;
    inventoryId?: number;
    imei?: string | null;
    productName?: string;
    model?: string;
    price?: number | null;
    costPrice?: number;
  };
  label?: string;
};

type ImeiEntry = { imei: string; inventoryId: number | null };

type LineForm = {
  id: string;
  variantId: number;
  inventoryId: number | null;
  imei: string | null;
  /** When set, one row can have multiple IMEIs (same model); quantity = imeis.length */
  imeis?: ImeiEntry[];
  quantity: number;
  costPrice: number;
  salePrice: number;
  model: string;
  variant: string;
  trackIMEI: boolean;
};

const IMEI_REGEX = /^[0-9]{15}$/;

/** Play short beep (optional sound feedback) */
function playScanBeep() {
  try {
    const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 800;
    osc.type = "sine";
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.08);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.08);
  } catch {
    // ignore
  }
}

const inputBase =
  "w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-300 focus:border-slate-400";

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

export default function NewSalePage() {
  const router = useRouter();
  const [customers, setCustomers] = useState<{ id: number; name: string; type?: string; creditLimit?: number | null; balance?: number }[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [invoiceNo, setInvoiceNo] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [salesperson, setSalesperson] = useState("");
  const [warehouse, setWarehouse] = useState("");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<LineForm[]>([]);
  const [discount, setDiscount] = useState(0);
  const [freight, setFreight] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [overrideCreditLimit, setOverrideCreditLimit] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [imeiLoading, setImeiLoading] = useState(false);
  const [printImeiOnInvoice, setPrintImeiOnInvoice] = useState(false);
  const [soundOnScan, setSoundOnScan] = useState(true);
  const [lastAddedLineId, setLastAddedLineId] = useState<string | null>(null);
  const entryInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (lastAddedLineId) {
      const t = setTimeout(() => setLastAddedLineId(null), 1500);
      return () => clearTimeout(t);
    }
  }, [lastAddedLineId]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [custRes, varRes, meRes, invNoRes] = await Promise.all([
        fetch("/api/customers", { credentials: "include" }),
        fetch("/api/variants", { credentials: "include" }),
        fetch("/api/auth/me", { credentials: "include" }),
        fetch("/api/sales/next-invoice-no", { credentials: "include" }),
      ]);
      const [cust, varData, meData, invNoData] = await Promise.all([
        custRes.json(),
        varRes.json(),
        meRes.ok ? meRes.json().catch(() => null) : Promise.resolve(null),
        invNoRes.ok ? invNoRes.json().catch(() => ({})) : Promise.resolve({}),
      ]);
      const me = meData;
      setCustomers(Array.isArray(cust) ? cust : []);
      setVariants(Array.isArray(varData) ? varData : []);
      if (me?.name) setSalesperson(me.name);
      if (invNoData?.invoiceNo) setInvoiceNo(invNoData.invoiceNo);
      if (cust.length && !customerId) setCustomerId(String(cust[0].id));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const runSearch = useCallback(async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const res = await fetch(
        `/api/pos/search?q=${encodeURIComponent(trimmed)}&customerType=DEALER`,
        { credentials: "include" }
      );
      const data = await res.json().catch(() => ({}));
      const results = Array.isArray(data.results) ? data.results : [];
      setSearchResults(results);
      setSearchOpen(true);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      if (searchQuery.trim()) runSearch(searchQuery);
      else setSearchResults([]);
    }, 200);
    return () => clearTimeout(t);
  }, [searchQuery, runSearch]);

  const variantMatches = searchQuery.trim()
    ? variants.filter(
        (v) =>
          v.product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          v.sku.toLowerCase().includes(searchQuery.toLowerCase())
      ).slice(0, 5)
    : [];

  const addLineFromImeiLookup = useCallback(
    (item: { variantId: number; id: number; imei: string | null; productName?: string; model?: string; price?: number | null; costPrice?: number }) => {
      const variantId = item.variantId;
      const v = variants.find((x) => x.id === variantId);
      const model = item.productName ?? item.model ?? v?.product.name ?? "—";
      const sku = v?.sku ?? "";
      const salePrice = Number(item.price) ?? 0;
      const costPrice = Number(item.costPrice) ?? 0;
      const imeiStr = (item.imei ?? "").trim();
      const entry: ImeiEntry = { imei: imeiStr, inventoryId: item.id };

      setLines((prev) => {
        const existing = prev.find((l) => l.variantId === variantId && l.trackIMEI);
        if (existing) {
          const existingImeis = existing.imeis ?? (existing.imei ? [{ imei: existing.imei, inventoryId: existing.inventoryId }] : []);
          const nextImeis = [...existingImeis, entry];
          const next = prev.map((l) =>
            l.id === existing.id
              ? { ...l, imeis: nextImeis, quantity: nextImeis.length, imei: null, inventoryId: null }
              : l
          );
          setLastAddedLineId(existing.id);
          return next;
        }
        const newId = crypto.randomUUID();
        setLastAddedLineId(newId);
        return [
          ...prev,
          {
            id: newId,
            variantId,
            inventoryId: null,
            imei: null,
            imeis: [entry],
            quantity: 1,
            costPrice,
            salePrice,
            model,
            variant: sku,
            trackIMEI: v?.product.trackIMEI ?? true,
          },
        ];
      });
      setSearchQuery("");
      setSearchOpen(false);
      setSearchResults([]);
      setToast({ message: "Added", type: "success" });
      setTimeout(() => setToast(null), 1200);
      if (soundOnScan) playScanBeep();
      requestAnimationFrame(() => entryInputRef.current?.focus());
    },
    [variants, soundOnScan]
  );

  const addLineByImei = useCallback(async () => {
    const raw = searchQuery.replace(/\D/g, "");
    if (raw.length !== 15 || imeiLoading) return;
    const already = lines.some((l) => {
      if (l.imeis?.length) return l.imeis.some((e) => e.imei === raw);
      return l.imei === raw;
    });
    if (already) {
      setToast({ message: "IMEI already on invoice", type: "error" });
      setTimeout(() => setToast(null), 3000);
      requestAnimationFrame(() => entryInputRef.current?.focus());
      return;
    }
    setImeiLoading(true);
    try {
      const res = await fetch(
        `/api/inventory/find-by-imei?imei=${encodeURIComponent(raw)}&customerType=DEALER`,
        { credentials: "include" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.found || !data.item) {
        const msg =
          data.status === "SOLD" || (data.error && String(data.error).toLowerCase().includes("sold"))
            ? "IMEI already sold"
            : "IMEI not found in inventory";
        setToast({ message: msg, type: "error" });
        setTimeout(() => setToast(null), 3000);
        requestAnimationFrame(() => entryInputRef.current?.focus());
        return;
      }
      addLineFromImeiLookup(data.item);
    } catch {
      setToast({ message: "IMEI not found in inventory", type: "error" });
      setTimeout(() => setToast(null), 3000);
      requestAnimationFrame(() => entryInputRef.current?.focus());
    } finally {
      setImeiLoading(false);
    }
  }, [searchQuery, imeiLoading, lines, addLineFromImeiLookup]);

  const addLineFromSearch = useCallback(
    (result: SearchResult) => {
      const item = result.item;
      const variantId = item.variantId;
      if (!variantId || item.price == null) return;
      const v = variants.find((x) => x.id === variantId);
      const model = item.productName ?? item.model ?? "—";
      const sku = v?.sku ?? "";
      const salePrice = Number(item.price) || 0;
      const costPrice = Number(item.costPrice) ?? 0;
      setLines((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          variantId,
          inventoryId: item.inventoryId ?? null,
          imei: item.imei ?? null,
          quantity: 1,
          costPrice,
          salePrice,
          model,
          variant: sku,
          trackIMEI: v?.product.trackIMEI ?? false,
        },
      ]);
      setSearchQuery("");
      setSearchOpen(false);
      setSearchResults([]);
      setToast({ message: "Product added", type: "success" });
      setTimeout(() => setToast(null), 2000);
      entryInputRef.current?.focus();
    },
    [variants]
  );

  const addLineFromVariant = useCallback(
    (v: Variant) => {
      const salePrice = Number(v.vipDealerPrice ?? v.dealerPrice ?? v.defaultSalePrice) || 0;
      setLines((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          variantId: v.id,
          inventoryId: null,
          imei: null,
          quantity: 1,
          costPrice: 0,
          salePrice,
          model: v.product.name,
          variant: v.sku,
          trackIMEI: v.product.trackIMEI,
        },
      ]);
      setSearchQuery("");
      setSearchOpen(false);
      setSearchResults([]);
      setToast({ message: "Variant added — scan IMEI for mobile", type: "success" });
      setTimeout(() => setToast(null), 2000);
      entryInputRef.current?.focus();
    },
    []
  );

  const handleEntryKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const raw = searchQuery.replace(/\D/g, "");
      if (raw.length === 15 && IMEI_REGEX.test(raw)) {
        addLineByImei();
        return;
      }
      if (searchResults.length > 0) {
        addLineFromSearch(searchResults[0]);
        return;
      }
      if (variantMatches.length > 0) {
        addLineFromVariant(variantMatches[0]);
        return;
      }
      if (searchQuery.trim()) runSearch(searchQuery);
    }
  };

  const removeLine = (id: string) => {
    setLines((prev) => prev.filter((l) => l.id !== id));
  };

  const updateLine = (id: string, updates: Partial<LineForm>) => {
    setLines((prev) =>
      prev.map((l) => (l.id === id ? { ...l, ...updates } : l))
    );
  };

  const selectedCustomer = customers.find((c) => c.id === Number(customerId));
  const isDealerOrRegular = selectedCustomer?.type === "DEALER" || selectedCustomer?.type === "REGULAR";
  const currentReceivable = selectedCustomer?.balance ?? 0;
  const creditLimit = selectedCustomer?.creditLimit;

  const subtotal = lines.reduce((s, l) => s + l.quantity * l.salePrice, 0);
  const grandTotal = Math.max(0, subtotal - discount + freight);
  const paid = paidAmount;
  const balance = Math.max(0, grandTotal - paid);
  const totalAfterSale = currentReceivable + balance;
  const creditExceeded = isDealerOrRegular && creditLimit != null && totalAfterSale > creditLimit;

  const mobileLinesMissingImei = lines.some((l) => {
    if (!l.trackIMEI) return false;
    if (l.imeis?.length) return false;
    return !l.imei || l.imei.trim().length !== 15;
  });
  const canSave =
    customerId &&
    invoiceNo &&
    lines.length > 0 &&
    lines.every((l) => l.variantId && l.salePrice > 0 && l.quantity >= 1) &&
    !mobileLinesMissingImei &&
    (!creditExceeded || overrideCreditLimit);

  const expandLines = (): { variantId: number; salePrice: number; inventoryId?: number; imei?: string }[] => {
    const out: { variantId: number; salePrice: number; inventoryId?: number; imei?: string }[] = [];
    for (const l of lines) {
      if (l.imeis?.length) {
        for (const e of l.imeis) {
          out.push({
            variantId: l.variantId,
            salePrice: l.salePrice,
            ...(e.inventoryId != null ? { inventoryId: e.inventoryId } : {}),
            ...(e.imei?.trim() ? { imei: e.imei.trim() } : {}),
          });
        }
        continue;
      }
      if (l.inventoryId != null || (l.imei && l.imei.trim() !== "")) {
        out.push({
          variantId: l.variantId,
          salePrice: l.salePrice,
          ...(l.inventoryId != null ? { inventoryId: l.inventoryId } : {}),
          ...(l.imei?.trim() ? { imei: l.imei.trim() } : {}),
        });
      } else {
        for (let i = 0; i < l.quantity; i++) {
          out.push({ variantId: l.variantId, salePrice: l.salePrice });
        }
      }
    }
    return out;
  };

  const handleSave = async (andPrint?: boolean) => {
    if (mobileLinesMissingImei) {
      setToast({ message: "IMEI required for mobile sale", type: "error" });
      setTimeout(() => setToast(null), 4000);
      return;
    }
    if (!canSave) {
      setToast({ message: "Fill required fields and add at least one product line.", type: "error" });
      setTimeout(() => setToast(null), 3000);
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          customerId: Number(customerId),
          invoiceNo,
          date,
          paidAmount: paid,
          paymentMethod,
          discount,
          freight,
          overrideCreditLimit: overrideCreditLimit || undefined,
          lines: expandLines(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed to save");
      const sale = data;
      setToast({ message: "Invoice saved successfully", type: "success" });
      setTimeout(() => {
        if (andPrint) {
          const showImei = printImeiOnInvoice ? "1" : "0";
          window.open(`/print/invoice/${sale.id}?showImei=${showImei}`, "_blank");
        }
        router.push(`/sales/${sale.id}`);
      }, 500);
    } catch (e) {
      setToast({
        message: e instanceof Error ? e.message : "Failed to save invoice",
        type: "error",
      });
      setTimeout(() => setToast(null), 4000);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (lines.length > 0 && !window.confirm("Discard this invoice?")) return;
    router.push("/sales");
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <span className="text-slate-500">Loading…</span>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <div className="mx-auto flex w-full max-w-[1800px] flex-1 flex-col p-3 md:p-4">
        {/* Compact top line */}
        <div className="mb-1 flex items-center gap-2">
          <Link href="/sales" className="text-xs font-medium text-slate-500 hover:text-slate-700">
            ← Sales
          </Link>
          <span className="text-slate-300">|</span>
          <span className="text-sm font-semibold text-slate-800">Sale Invoice</span>
        </div>

        {toast && (
          <div
            className={`mb-2 rounded-lg px-3 py-1.5 text-sm font-medium ${
              toast.type === "success" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
            }`}
          >
            {toast.message}
          </div>
        )}
        {mobileLinesMissingImei && (
          <div className="mb-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-800">
            IMEI required for mobile sale. Add or scan IMEI for each mobile product line.
          </div>
        )}
        {creditExceeded && (
          <div className="mb-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            <strong>Credit limit exceeded.</strong>{" "}
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={overrideCreditLimit}
                onChange={(e) => setOverrideCreditLimit(e.target.checked)}
                className="rounded border-slate-300"
              />
              Override credit limit
            </label>
          </div>
        )}

        {/* ——— 1. COMPACT HEADER (single row) ——— */}
        <section className="mb-2 flex flex-wrap items-end gap-x-3 gap-y-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
          <div className="min-w-[140px]">
            <label className="block text-[10px] font-medium uppercase text-slate-500">Dealer</label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className={`${inputBase} py-1.5 text-sm`}
            >
              <option value="">Select</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="w-24">
            <label className="block text-[10px] font-medium uppercase text-slate-500">Invoice No</label>
            <input type="text" value={invoiceNo} readOnly className={`${inputBase} py-1.5 text-sm bg-slate-50 cursor-not-allowed`} title="Auto-generated" />
          </div>
          <div className="w-32">
            <label className="block text-[10px] font-medium uppercase text-slate-500">Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${inputBase} py-1.5 text-sm`} />
          </div>
          <div className="w-24">
            <label className="block text-[10px] font-medium uppercase text-slate-500">Payment</label>
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className={`${inputBase} py-1.5 text-sm`}>
              <option value="Cash">Cash</option>
              <option value="Bank">Bank</option>
              <option value="Credit">Credit</option>
            </select>
          </div>
          <div className="w-28">
            <label className="block text-[10px] font-medium uppercase text-slate-500">Salesperson</label>
            <input type="text" value={salesperson} onChange={(e) => setSalesperson(e.target.value)} placeholder="—" className={`${inputBase} py-1.5 text-sm`} />
          </div>
          <div className="w-24">
            <label className="block text-[10px] font-medium uppercase text-slate-500">Warehouse</label>
            <input type="text" value={warehouse} onChange={(e) => setWarehouse(e.target.value)} placeholder="—" className={`${inputBase} py-1.5 text-sm`} />
          </div>
          <div className="min-w-[160px] flex-1">
            <label className="block text-[10px] font-medium uppercase text-slate-500">Notes</label>
            <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="—" className={`${inputBase} py-1.5 text-sm`} />
          </div>
        </section>

        {/* ——— 2. SEARCH / IMEI BAR (compact) ——— */}
        <section className="mb-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
          <div className="relative">
            <input
              ref={entryInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => (searchResults.length > 0 || variantMatches.length > 0) && setSearchOpen(true)}
              onKeyDown={handleEntryKeyDown}
              placeholder="Search model or scan IMEI (15 digits) — Press Enter to add"
              className={`${inputBase} py-2 text-sm`}
              autoFocus
            />
            {searching && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">Searching…</span>}
            {searchOpen && (searchResults.length > 0 || variantMatches.length > 0) && (
              <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                {searchResults.map((r, i) => (
                  <button key={i} type="button" onClick={() => addLineFromSearch(r)} className="w-full px-3 py-2 text-left text-sm text-slate-800 hover:bg-slate-100">
                    {r.label ?? r.item.productName ?? "—"}
                  </button>
                ))}
                {variantMatches.map((v) => (
                  <button key={v.id} type="button" onClick={() => addLineFromVariant(v)} className="w-full px-3 py-2 text-left text-sm text-slate-800 hover:bg-slate-100">
                    {v.product.name} — {v.sku} (variant)
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ——— 3. LARGE FULL-WIDTH PRODUCT TABLE ——— */}
        <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex-1 overflow-auto">
            <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="text-left px-4 py-3 font-semibold text-slate-700">Model</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-700">Variant</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-700 w-36">IMEI</th>
                    <th className="text-right px-4 py-3 font-semibold text-slate-700 w-20">Qty</th>
                    <th className="text-right px-4 py-3 font-semibold text-slate-700 w-28">Price</th>
                    <th className="text-right px-4 py-3 font-semibold text-slate-700 w-32">Total</th>
                    <th className="w-20 px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {lines.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                        Search model or scan IMEI above. Press Enter to add.
                      </td>
                    </tr>
                  ) : (
                    lines.map((line) => {
                      const lineTotal = line.quantity * line.salePrice;
                      const imeiCount = line.imeis?.length ?? (line.imei && line.imei.trim().length === 15 ? 1 : 0);
                      const hasImei = imeiCount > 0;
                      const qtyDisplay = line.trackIMEI ? (line.imeis?.length ?? (line.imei ? 1 : 0)) : line.quantity;
                      const isHighlight = line.id === lastAddedLineId;
                      return (
                        <tr
                          key={line.id}
                          className={`border-b border-slate-100 hover:bg-slate-50/50 transition-colors duration-500 ${
                            isHighlight ? "bg-emerald-300/90" : ""
                          } ${line.trackIMEI && !hasImei ? "bg-rose-50/50" : ""}`}
                        >
                          <td className="px-4 py-3 font-medium text-slate-900">{line.model}</td>
                          <td className="px-4 py-3 text-slate-600">{line.variant}</td>
                          <td className="px-4 py-3">
                            {line.imeis?.length ? (
                              <span className="font-mono text-slate-800 text-xs">
                                {line.imeis[0].imei}
                                {line.imeis.length > 1 ? ` (+${line.imeis.length - 1} more)` : ""}
                              </span>
                            ) : hasImei && line.imei ? (
                              <span className="font-mono text-slate-800">{line.imei}</span>
                            ) : line.trackIMEI ? (
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={15}
                                value={line.imei ?? ""}
                                onChange={(e) => {
                                  const v = e.target.value.replace(/\D/g, "");
                                  updateLine(line.id, { imei: v || null });
                                }}
                                placeholder="Scan or enter 15 digits"
                                className={`${inputBase} w-full max-w-[140px] py-1.5 font-mono text-xs`}
                              />
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {line.trackIMEI ? (
                              <span className="text-slate-700 font-medium">{qtyDisplay}</span>
                            ) : (
                              <input
                                type="number"
                                min={1}
                                value={line.quantity}
                                onChange={(e) =>
                                  updateLine(line.id, {
                                    quantity: Math.max(1, parseInt(e.target.value, 10) || 1),
                                  })
                                }
                                className={`${inputBase} w-16 py-1.5 text-right`}
                              />
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <input
                              type="number"
                              min={0}
                              step="1"
                              value={line.salePrice || ""}
                              onChange={(e) =>
                                updateLine(line.id, {
                                  salePrice: Math.max(0, parseFloat(e.target.value) || 0),
                                })
                              }
                              className={`${inputBase} w-24 py-1.5 text-right`}
                            />
                          </td>
                          <td className="px-4 py-3 text-right font-medium text-slate-900">
                            {formatCurrency(lineTotal)}
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => removeLine(line.id)}
                              className="rounded px-2 py-1 text-sm text-rose-600 hover:bg-rose-50"
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
            </table>
          </div>
        </section>

        {/* ——— 4. SUMMARY SECTION (below table) ——— */}
        <section className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <div className="flex items-center gap-2">
              <span className="text-slate-500">Subtotal</span>
              <span className="font-medium text-slate-900 min-w-[80px] text-right">{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-500">Discount</span>
              <input type="number" min={0} value={discount || ""} onChange={(e) => setDiscount(Math.max(0, parseFloat(e.target.value) || 0))} className={`${inputBase} w-24 py-1.5 text-right text-sm`} />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-500">Freight / Other</span>
              <input type="number" min={0} value={freight || ""} onChange={(e) => setFreight(Math.max(0, parseFloat(e.target.value) || 0))} className={`${inputBase} w-24 py-1.5 text-right text-sm`} />
            </div>
            <div className="flex items-center gap-2 border-l border-slate-200 pl-4">
              <span className="font-medium text-slate-700">Grand Total</span>
              <span className="font-bold text-slate-900 min-w-[90px] text-right">{formatCurrency(grandTotal)}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-500">Paid Amount</span>
              <input type="number" min={0} value={paidAmount || ""} onChange={(e) => setPaidAmount(Math.max(0, parseFloat(e.target.value) || 0))} className={`${inputBase} w-24 py-1.5 text-right text-sm`} />
            </div>
            <div className="flex items-center gap-2 ml-auto border-l border-slate-200 pl-4">
              <span className="font-medium text-amber-700">Remaining Balance</span>
              <span className="font-bold text-amber-700 min-w-[90px] text-right">{formatCurrency(balance)}</span>
            </div>
          </div>
        </section>

        {/* ——— 5. BOTTOM INVOICE TOOLBAR (single row) ——— */}
        <section className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
          <Link href="/sales" className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Invoice View
          </Link>
          <button type="button" disabled className="cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-400" title="No previous invoice">
            ← Previous
          </button>
          <button type="button" disabled className="cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-400" title="No next invoice">
            Next →
          </button>
          <label className="ml-2 flex items-center gap-1.5 text-sm text-slate-700">
            <input type="checkbox" checked={printImeiOnInvoice} onChange={(e) => setPrintImeiOnInvoice(e.target.checked)} className="rounded border-slate-300" />
            Print IMEI on Invoice
          </label>
          <label className="flex items-center gap-1.5 text-sm text-slate-700" title="Play beep after successful IMEI scan">
            <input type="checkbox" checked={soundOnScan} onChange={(e) => setSoundOnScan(e.target.checked)} className="rounded border-slate-300" />
            Sound on scan
          </label>
          <button
            type="button"
            onClick={() => handleSave(false)}
            disabled={!canSave || saving}
            className="ml-auto rounded-lg bg-slate-800 px-4 py-1.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save Invoice"}
          </button>
          <button
            type="button"
            onClick={() => handleSave(true)}
            disabled={!canSave || saving}
            className="rounded-lg bg-slate-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save & Print"}
          </button>
        </section>
      </div>
    </div>
  );
}
