"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const IMEI_REGEX = /^[0-9]{15}$/;

type Variant = {
  id: number;
  sku: string;
  dealerPrice?: number | null;
  defaultSalePrice: number;
  product: { name: string; trackIMEI: boolean };
};

type BulkRow = {
  id: string;
  variantId: number;
  variantDisplay: string;
  unitPrice: number;
  imeis: string[];
  imeiInput: string;
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toFixed(2);
}

function getNextInvoiceNo(): string {
  return `INV-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

export default function DealerBulkSalePage() {
  const router = useRouter();
  const [dealers, setDealers] = useState<{ id: number; name: string; shopName?: string | null; creditLimit?: number | null; balance: number }[]>([]);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [inventory, setInventory] = useState<{ variantId: number; imei: string | null; variant?: { id: number } }[]>([]);
  const [dealerId, setDealerId] = useState("");
  const [invoiceNo, setInvoiceNo] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [paidAmount, setPaidAmount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [overrideCreditLimit, setOverrideCreditLimit] = useState(false);
  const [rows, setRows] = useState<BulkRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [creditAlert, setCreditAlert] = useState<string | null>(null);

  const selectedDealer = dealers.find((d) => d.id === Number(dealerId));

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [dealersRes, variantsRes, invRes] = await Promise.all([
        fetch("/api/dealers", { credentials: "include" }),
        fetch("/api/variants", { credentials: "include" }),
        fetch("/api/inventory?status=IN_STOCK", { credentials: "include" }),
      ]);
      const [dealersData, variantsData, invData] = await Promise.all([
        dealersRes.json(),
        variantsRes.json(),
        invRes.json(),
      ]);
      setDealers(Array.isArray(dealersData) ? dealersData : []);
      setVariants(Array.isArray(variantsData) ? variantsData : []);
      setInventory(Array.isArray(invData) ? invData : []);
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

  const totalAmount = rows.reduce((s, r) => s + r.imeis.length * r.unitPrice, 0);
  const paid = parseFloat(paidAmount) || 0;
  const dueAmount = Math.max(0, totalAmount - paid);

  useEffect(() => {
    if (!selectedDealer || selectedDealer.creditLimit == null) {
      setCreditAlert(null);
      return;
    }
    const currentReceivable = selectedDealer.balance ?? 0;
    const totalAfterSale = currentReceivable + dueAmount;
    if (totalAfterSale > selectedDealer.creditLimit) {
      setCreditAlert(
        `Credit limit exceeded. Limit: ${formatCurrency(selectedDealer.creditLimit)}, Current due: ${formatCurrency(currentReceivable)}, New sale: ${formatCurrency(dueAmount)}. Total would be ${formatCurrency(totalAfterSale)}.`
      );
    } else {
      setCreditAlert(null);
    }
  }, [selectedDealer, dueAmount]);

  const addRow = (variant?: Variant) => {
    const v = variant ?? variants[0];
    if (!v) return;
    const price = v.dealerPrice ?? v.defaultSalePrice ?? 0;
    setRows((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        variantId: v.id,
        variantDisplay: `${v.product.name} — ${v.sku}`,
        unitPrice: price,
        imeis: [],
        imeiInput: "",
      },
    ]);
  };

  const removeRow = (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const updateRow = (id: string, updates: Partial<BulkRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...updates } : r)));
  };

  const addImeiToRow = useCallback(
    async (rowId: string, imeiRaw: string) => {
      const imei = imeiRaw.replace(/\D/g, "");
      if (!IMEI_REGEX.test(imei)) {
        setToast({ message: "IMEI must be exactly 15 digits.", type: "error" });
        return;
      }
      const usedImeis = new Set(rows.flatMap((r) => r.imeis));
      if (usedImeis.has(imei)) {
        setToast({ message: "IMEI already in invoice", type: "error" });
        return;
      }
      const row = rows.find((r) => r.id === rowId);
      if (!row) return;
      const item = inventory.find((i) => i.imei === imei && (i.variantId ?? i.variant?.id) === row.variantId);
      if (!item) {
        const res = await fetch(`/api/inventory/find-by-imei?imei=${imei}&customerType=DEALER`);
        const data = await res.json();
        if (!data.found || !data.item) {
          setToast({ message: data.error ?? "IMEI not available", type: "error" });
          return;
        }
        if (data.item.variantId !== row.variantId) {
          setToast({ message: "IMEI does not match selected variant", type: "error" });
          return;
        }
      }
      setRows((prev) =>
        prev.map((r) =>
          r.id === rowId
            ? { ...r, imeis: [...r.imeis, imei], imeiInput: "" }
            : r
        )
      );
      setToast({ message: "IMEI added", type: "success" });
    },
    [rows, inventory]
  );

  const removeImeiFromRow = (rowId: string, imei: string) => {
    setRows((prev) =>
      prev.map((r) =>
        r.id === rowId ? { ...r, imeis: r.imeis.filter((x) => x !== imei) } : r
      )
    );
  };

  const canSave =
    dealerId &&
    invoiceNo &&
    rows.length > 0 &&
    rows.some((r) => r.imeis.length > 0) &&
    rows.every((r) => r.unitPrice > 0) &&
    (!creditAlert || overrideCreditLimit);

  const handleSave = async () => {
    if (!canSave) {
      setToast({ message: "Fill required fields. Add at least one IMEI per product.", type: "error" });
      return;
    }
    setSaving(true);
    setToast(null);
    try {
      const lines = rows
        .filter((r) => r.imeis.length > 0)
        .map((r) => ({
          variantId: r.variantId,
          imeis: r.imeis,
          salePrice: r.unitPrice,
        }));
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          customerId: Number(dealerId),
          customerType: "DEALER",
          invoiceNo,
          date,
          paidAmount: paid,
          paymentMethod,
          overrideCreditLimit: overrideCreditLimit || undefined,
          lines,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Failed to save");
      setToast({ message: "Sale saved successfully", type: "success" });
      setTimeout(() => {
        router.push(`/sales/${data.id}`);
      }, 800);
    } catch (e) {
      setToast({ message: e instanceof Error ? e.message : "Failed to save", type: "error" });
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
        <h1 className="text-xl font-semibold text-slate-900">Dealer Bulk Sale</h1>
        <p className="text-sm text-slate-500 mt-1">
          Add multiple variants and IMEIs in one invoice. Total calculated automatically.
        </p>
      </div>

      {toast && (
        <div
          className={`rounded-lg px-4 py-2 text-sm font-medium ${
            toast.type === "success" ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
          }`}
        >
          {toast.message}
        </div>
      )}

      {creditAlert && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <strong>Credit limit exceeded.</strong> {creditAlert}
          <label className="ml-4 inline-flex items-center gap-2">
            <input
              type="checkbox"
              checked={overrideCreditLimit}
              onChange={(e) => setOverrideCreditLimit(e.target.checked)}
            />
            Override credit limit
          </label>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Dealer *</label>
          <select
            value={dealerId}
            onChange={(e) => setDealerId(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white"
          >
            <option value="">Select dealer</option>
            {dealers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} {d.shopName ? `(${d.shopName})` : ""} — Bal: {formatCurrency(d.balance ?? 0)}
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
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Paid Amount</label>
          <input
            type="number"
            step="0.01"
            min="0"
            value={paidAmount}
            onChange={(e) => setPaidAmount(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-medium text-slate-900">Product Lines</h3>
          <button
            type="button"
            onClick={() => addRow()}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800"
          >
            + Add Product
          </button>
        </div>

        {rows.length === 0 ? (
          <p className="text-slate-500 text-sm py-4">Click &quot;Add Product&quot; to add variants and scan IMEIs.</p>
        ) : (
          <div className="space-y-4">
            {rows.map((row) => (
              <div key={row.id} className="border border-slate-200 rounded-lg p-4 bg-slate-50/50">
                <div className="flex flex-wrap gap-4 items-start justify-between mb-3">
                  <div className="flex-1 min-w-[200px]">
                    <label className="block text-xs font-medium text-slate-600 mb-1">Variant</label>
                    <select
                      value={row.variantId}
                      onChange={(e) => {
                        const v = variants.find((x) => x.id === Number(e.target.value));
                        if (v) {
                          updateRow(row.id, {
                            variantId: v.id,
                            variantDisplay: `${v.product.name} — ${v.sku}`,
                            unitPrice: v.dealerPrice ?? v.defaultSalePrice ?? 0,
                          });
                        }
                      }}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white"
                    >
                      {variants.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.product.name} — {v.sku}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="w-28">
                    <label className="block text-xs font-medium text-slate-600 mb-1">Unit Price</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={row.unitPrice}
                      onChange={(e) => updateRow(row.id, { unitPrice: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() => removeRow(row.id)}
                      className="px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 rounded-lg"
                    >
                      Remove
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-600">IMEIs (Qty: {row.imeis.length})</label>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={15}
                      value={row.imeiInput}
                      onChange={(e) => updateRow(row.id, { imeiInput: e.target.value.replace(/\D/g, "") })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addImeiToRow(row.id, row.imeiInput);
                        }
                      }}
                      placeholder="Scan or type 15-digit IMEI..."
                      className="px-3 py-2 text-sm rounded-lg border border-slate-200 font-mono w-48"
                    />
                    <button
                      type="button"
                      onClick={() => addImeiToRow(row.id, row.imeiInput)}
                      className="px-3 py-2 text-sm font-medium rounded-lg bg-slate-700 text-white hover:bg-slate-600"
                    >
                      Add
                    </button>
                  </div>
                  {row.imeis.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {row.imeis.map((imei) => (
                        <span
                          key={imei}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-200 text-slate-800 text-xs font-mono"
                        >
                          {imei}
                          <button
                            type="button"
                            onClick={() => removeImeiFromRow(row.id, imei)}
                            className="text-rose-600 hover:text-rose-800"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-2">
                  Line total: {formatCurrency(row.imeis.length * row.unitPrice)} ({row.imeis.length} × {formatCurrency(row.unitPrice)})
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap justify-between items-center gap-4">
        <div>
          <p className="text-sm text-slate-500">Total Amount</p>
          <p className="text-2xl font-bold text-slate-900">{formatCurrency(totalAmount)}</p>
          <p className="text-sm text-amber-600">Due: {formatCurrency(dueAmount)}</p>
        </div>
        <div className="flex gap-2">
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200"
          >
            <option value="Cash">Cash</option>
            <option value="Bank">Bank</option>
            <option value="Card">Card</option>
          </select>
          <button
            type="button"
            onClick={handleSave}
            disabled={!canSave || saving}
            className="px-6 py-2.5 rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? "Saving…" : "Save Invoice"}
          </button>
        </div>
      </div>
    </div>
  );
}
