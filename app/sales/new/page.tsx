"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type Variant = {
  id: number;
  sku: string;
  defaultSalePrice: number;
  product: { name: string; trackIMEI: boolean };
};

type InventoryItem = {
  id: number;
  variantId: number;
  imei: string | null;
  purchasePrice: number;
  variant: { sku: string; product: { name: string } };
};

type LineForm = {
  id: string;
  variantId: number;
  inventoryId: number | null;
  imei: string | null; // IMEI string for API and duplicate check
  salePrice: number;
  variantDisplay?: string;
  imeiDisplay?: string;
};

const inputBase =
  "w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-200 focus:border-slate-300";

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

function getNextInvoiceNo(): string {
  return `INV-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

export default function NewSalePage() {
  const [customers, setCustomers] = useState<{ id: number; name: string; type?: string; creditLimit?: number | null; balance?: number }[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [invoiceNo, setInvoiceNo] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [paidAmount, setPaidAmount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [overrideCreditLimit, setOverrideCreditLimit] = useState(false);
  const [lines, setLines] = useState<LineForm[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [imeiInput, setImeiInput] = useState("");
  const [imeiLoading, setImeiLoading] = useState(false);
  const imeiInputRef = React.useRef<HTMLInputElement>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [custRes, varRes, invRes] = await Promise.all([
        fetch("/api/customers"),
        fetch("/api/variants"),
        fetch("/api/inventory?status=IN_STOCK"),
      ]);
      const [cust, varData, inv] = await Promise.all([
        custRes.json(),
        varRes.json(),
        invRes.json(),
      ]);
      setCustomers(cust);
      setVariants(varData);
      setInventory(inv);
      if (cust.length && !customerId) setCustomerId(String(cust[0].id));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!invoiceNo) setInvoiceNo(getNextInvoiceNo());
  }, [invoiceNo]);

  const totalAmount = lines.reduce((s, l) => s + l.salePrice, 0);
  const paid = parseFloat(paidAmount) || 0;
  const dueAmount = Math.max(0, totalAmount - paid);

  const selectedCustomer = customers.find((c) => c.id === Number(customerId));
  const isDealerOrRegular = selectedCustomer?.type === "DEALER" || selectedCustomer?.type === "REGULAR";
  const currentReceivable = selectedCustomer?.balance ?? 0;
  const creditLimit = selectedCustomer?.creditLimit;
  const totalAfterSale = currentReceivable + dueAmount;
  const creditExceeded = isDealerOrRegular && creditLimit != null && totalAfterSale > creditLimit;

  const addLine = (line?: Partial<LineForm>) => {
    setLines((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        variantId: line?.variantId ?? 0,
        inventoryId: line?.inventoryId ?? null,
        imei: line?.imei ?? null,
        salePrice: line?.salePrice ?? 0,
        variantDisplay: line?.variantDisplay,
        imeiDisplay: line?.imeiDisplay,
      },
    ]);
  };

  const IMEI_REGEX = /^[0-9]{15}$/;
  const addLineByImei = useCallback(async () => {
    const imei = imeiInput.trim();
    if (!imei || imeiLoading) return;
    if (!IMEI_REGEX.test(imei)) {
      setToast({ message: "IMEI must be exactly 15 digits.", type: "error" });
      setTimeout(() => setToast(null), 3000);
      return;
    }
    const alreadyUsed = lines.some((l) => l.imei === imei);
    if (alreadyUsed) {
      setToast({ message: "Duplicate IMEI: already in this invoice", type: "error" });
      setTimeout(() => setToast(null), 3000);
      return;
    }
    setImeiLoading(true);
    try {
      const res = await fetch(`/api/inventory/find-by-imei?imei=${encodeURIComponent(imei)}`);
      const data = await res.json();
      if (!res.ok || !data.found) {
        setToast({ message: data.error ?? "IMEI not available", type: "error" });
        setTimeout(() => setToast(null), 3000);
        return;
      }
      const { item } = data;
      addLine({
        variantId: item.variantId,
        inventoryId: item.id,
        imei: item.imei,
        salePrice: item.variant.defaultSalePrice,
        variantDisplay: `${item.variant.product.name} — ${item.variant.sku}`,
        imeiDisplay: item.imei,
      });
      setToast({ message: "IMEI added successfully", type: "success" });
      setTimeout(() => setToast(null), 2000);
      setImeiInput("");
      imeiInputRef.current?.focus();
    } catch (err) {
      setToast({ message: "Failed to lookup IMEI", type: "error" });
      setTimeout(() => setToast(null), 3000);
    } finally {
      setImeiLoading(false);
    }
  }, [imeiInput, imeiLoading, lines]);

  useEffect(() => {
    imeiInputRef.current?.focus();
  }, [loading]);

  const removeLine = (id: string) => {
    setLines((prev) => prev.filter((l) => l.id !== id));
  };

  const updateLine = (id: string, updates: Partial<LineForm>) => {
    setLines((prev) =>
      prev.map((l) => (l.id === id ? { ...l, ...updates } : l))
    );
  };

  const getAvailableForVariant = (variantId: number) =>
    inventory.filter((i) => i.variantId === variantId);

  const needsImei = (variantId: number) => {
    const v = variants.find((x) => x.id === variantId);
    return v?.product.trackIMEI ?? false;
  };

  const canSave =
    customerId &&
    invoiceNo &&
    lines.length > 0 &&
    lines.every((l) => {
      if (!l.variantId || l.salePrice <= 0) return false;
      if (needsImei(l.variantId) && !l.inventoryId && !l.imei) return false;
      return true;
    }) &&
    (!creditExceeded || overrideCreditLimit);

  const handleSave = async () => {
    if (!canSave) {
      alert("Please fill all required fields. IMEI must be selected for IMEI-tracked variants.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: Number(customerId),
          invoiceNo,
          date,
          paidAmount: paid,
          paymentMethod,
          overrideCreditLimit: overrideCreditLimit || undefined,
          lines: lines.map((l) => ({
            variantId: l.variantId,
            imei: l.imei || undefined,
            inventoryId: l.inventoryId || undefined,
            salePrice: l.salePrice,
          })),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed to save");
      }
      const sale = await res.json();
      setToast({ message: "Sale saved successfully", type: "success" });
      setTimeout(() => {
        window.location.href = `/sales/${sale.id}`;
      }, 500);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to save sale");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <span className="text-slate-500">Loading…</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/sales" className="text-sm font-medium text-slate-500 hover:text-slate-700 mb-1 inline-block">
          ← Sales
        </Link>
        <h1 className="text-xl font-semibold text-slate-900">New Sale Invoice</h1>
      </div>

      {toast && (
        <div
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            toast.type === "success"
              ? "bg-emerald-100 text-emerald-800"
              : "bg-rose-100 text-rose-800"
          }`}
        >
          {toast.message}
        </div>
      )}

      {creditExceeded && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <strong>Credit limit exceeded.</strong> Credit Limit: {formatCurrency(creditLimit!)}, Current Due:{" "}
          {formatCurrency(currentReceivable)}, New Sale: {formatCurrency(dueAmount)}. Total would be{" "}
          {formatCurrency(totalAfterSale)}.
          <label className="ml-4 inline-flex items-center gap-2 mt-2">
            <input
              type="checkbox"
              checked={overrideCreditLimit}
              onChange={(e) => setOverrideCreditLimit(e.target.checked)}
            />
            Override credit limit
          </label>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <label className="block text-xs font-medium text-slate-600 mb-2">
          IMEI Scanner — Scan or type IMEI (15 digits), press Enter to add
        </label>
        <div className="flex flex-col gap-1">
          <input
            ref={imeiInputRef}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={15}
            value={imeiInput}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, "");
              setImeiInput(v);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addLineByImei();
              }
            }}
            placeholder="15-digit IMEI..."
            className={`${inputBase} max-w-md font-mono`}
            disabled={imeiLoading}
            autoFocus
          />
          {imeiInput.length > 0 && imeiInput.length !== 15 && (
            <span className="text-xs text-amber-600">
              IMEI must be exactly 15 digits. ({imeiInput.length}/15)
            </span>
          )}
          {imeiInput.length === 15 && (
            <span className="text-xs text-emerald-600">Valid format — press Enter to add</span>
          )}
        </div>
        {imeiLoading && (
          <span className="ml-2 text-sm text-slate-500">Looking up…</span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Customer *</label>
          <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className={inputBase}
          >
            <option value="">Select customer</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Invoice No *</label>
          <input
            type="text"
            value={invoiceNo}
            onChange={(e) => setInvoiceNo(e.target.value)}
            className={inputBase}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={inputBase}
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex justify-between items-center">
          <h3 className="font-medium text-slate-700">Product Lines</h3>
          <button
            type="button"
            onClick={() => addLine()}
            className="px-3 py-1.5 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800"
          >
            + Add Line
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-2 font-medium text-slate-600">Variant</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">IMEI</th>
                <th className="text-right px-4 py-2 font-medium text-slate-600">Sale Price</th>
                <th className="w-12" />
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => {
                const v = variants.find((x) => x.id === line.variantId);
                const available = getAvailableForVariant(line.variantId);
                const selectedItem = line.inventoryId
                  ? inventory.find((i) => i.id === line.inventoryId)
                  : null;
                const usedIds = new Set(
                  lines.filter((l) => l.id !== line.id).map((l) => l.inventoryId).filter(Boolean)
                );
                const availableFiltered = available.filter((i) => !usedIds.has(i.id));

                return (
                  <tr key={line.id} className="border-b border-slate-100">
                    <td className="px-4 py-2">
                      <select
                        value={line.variantId || ""}
                        onChange={(e) => {
                          const vid = Number(e.target.value);
                          const variant = variants.find((x) => x.id === vid);
                          updateLine(line.id, {
                            variantId: vid,
                            inventoryId: null,
                            imei: null,
                            imeiDisplay: undefined,
                            salePrice: variant?.defaultSalePrice ?? 0,
                          });
                        }}
                        className={`${inputBase} py-1.5 min-w-[180px]`}
                      >
                        <option value="">Select variant</option>
                        {variants.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.product.name} — {v.sku}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-2">
                      {line.variantId && needsImei(line.variantId) ? (
                        <select
                          value={line.inventoryId || ""}
                          onChange={(e) => {
                            const id = e.target.value ? Number(e.target.value) : null;
                            const item = id ? inventory.find((i) => i.id === id) : null;
                            updateLine(line.id, {
                              inventoryId: id,
                              imei: item?.imei ?? null,
                              imeiDisplay: item?.imei ?? undefined,
                            });
                          }}
                          className={`${inputBase} py-1.5 min-w-[140px]`}
                        >
                          <option value="">Select IMEI</option>
                          {availableFiltered.map((i) => (
                            <option key={i.id} value={i.id}>
                              {i.imei ?? `Item #${i.id}`}
                            </option>
                          ))}
                          {availableFiltered.length === 0 && (
                            <option value="" disabled>
                              No stock
                            </option>
                          )}
                        </select>
                      ) : (
                        <span className="text-slate-400 text-xs">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={line.salePrice || ""}
                        onChange={(e) =>
                          updateLine(line.id, {
                            salePrice: parseFloat(e.target.value) || 0,
                          })
                        }
                        className={`${inputBase} py-1.5 w-24 text-right`}
                      />
                    </td>
                    <td className="px-4 py-2">
                      <button
                        type="button"
                        onClick={() => removeLine(line.id)}
                        className="text-rose-600 hover:text-rose-700 text-sm"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Payment Method</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className={inputBase}
            >
              <option value="Cash">Cash</option>
              <option value="Bank">Bank</option>
              <option value="Credit">Credit</option>
            </select>
          </div>
          <div className="flex items-center gap-2 pt-6">
            <input
              type="checkbox"
              id="overrideCredit"
              checked={overrideCreditLimit}
              onChange={(e) => setOverrideCreditLimit(e.target.checked)}
              className="rounded border-slate-300"
            />
            <label htmlFor="overrideCredit" className="text-xs text-amber-700 font-medium">
              Override credit limit (admin)
            </label>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Paid Amount</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={paidAmount}
              onChange={(e) => setPaidAmount(e.target.value)}
              className={inputBase}
            />
          </div>
        </div>
        <div className="flex justify-between items-center pt-4 border-t border-slate-200">
          <div className="text-sm">
            <span className="text-slate-600">Total: </span>
            <span className="font-semibold text-slate-900">{formatCurrency(totalAmount)}</span>
            <span className="text-slate-600 ml-4">Paid: </span>
            <span className="text-slate-800">{formatCurrency(paid)}</span>
            <span className="text-slate-600 ml-4">Due: </span>
            <span className="font-medium text-amber-700">{formatCurrency(dueAmount)}</span>
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={!canSave || saving}
            className="px-6 py-2.5 rounded-lg bg-slate-900 text-white font-medium hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save Sale"}
          </button>
        </div>
      </div>
    </div>
  );
}
