"use client";

import React, { useState, useRef, useEffect, useMemo, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  useAppState,
  type ProductLineRecord,
  type PaymentMethod,
  type Condition,
} from "@/app/contexts/AppStateContext";
import { InvoicePaperView } from "@/components/InvoicePaperView";

function getNextInvoiceNumber(purchases: { invoiceNumber: string }[]): string {
  const nums = purchases
    .map((p) => parseInt(p.invoiceNumber.replace(/^INV-/, ""), 10))
    .filter((n) => !Number.isNaN(n));
  const max = nums.length > 0 ? Math.max(...nums) : 0;
  return `INV-${String(max + 1).padStart(4, "0")}`;
}

function generateRandomIMEI(): string {
  return Array.from({ length: 15 }, () =>
    Math.floor(Math.random() * 10)
  ).join("");
}

function isValidIMEI(imei: string): boolean {
  return /^\d{15}$/.test(imei);
}

function toSafeInt(
  value: string | number | undefined | null,
  defaultValue = 0
): number {
  if (value === "" || value === undefined || value === null)
    return defaultValue;
  const num = typeof value === "number" ? value : parseInt(String(value), 10);
  return Number.isNaN(num) ? defaultValue : Math.max(0, num);
}

function toSafeFloat(
  value: string | number | undefined | null,
  defaultValue = 0
): number {
  if (value === "" || value === undefined || value === null)
    return defaultValue;
  const num = typeof value === "number" ? value : parseFloat(String(value));
  return Number.isNaN(num) ? defaultValue : Math.max(0, num);
}

const inputBase =
  "w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-200 focus:border-slate-300 transition-all";

type InvoiceStatus = "draft" | "saved" | "cancelled";

interface ProductLineForm extends Omit<ProductLineRecord, "condition" | "warrantyDays" | "boxStatus"> {
  condition: Condition;
  warrantyDays: number;
  boxStatus: boolean;
}

function StatusBadge({ status }: { status: "Paid" | "Unpaid" | "Partial" }) {
  const styles = {
    Paid: "bg-emerald-100 text-emerald-700",
    Unpaid: "bg-rose-100 text-rose-700",
    Partial: "bg-amber-100 text-amber-700",
  };
  return (
    <span
      className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${styles[status]}`}
    >
      {status}
    </span>
  );
}

type SupplierOption = { id: string; name: string };
type VariantOption = {
  id: number;
  sku: string;
  defaultPurchasePrice: number;
  product: { name: string; trackIMEI: boolean };
};

function PurchasePageContent() {
  const { purchases, getGlobalImeis, savePurchase, cancelPurchase } =
    useAppState();
  const searchParams = useSearchParams();
  const router = useRouter();
  const appliedReorderParams = useRef(false);

  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [variants, setVariants] = useState<VariantOption[]>([]);
  const [supplier, setSupplier] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [date, setDate] = useState(() =>
    new Date().toISOString().split("T")[0]
  );
  const [paidAmount, setPaidAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Cash");
  const [productLines, setProductLines] = useState<ProductLineForm[]>([]);

  const [imeiPopupRowId, setImeiPopupRowId] = useState<string | null>(null);
  const [imeiInput, setImeiInput] = useState("");
  const [imeiError, setImeiError] = useState("");
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editImeiValue, setEditImeiValue] = useState("");
  const imeiInputRef = useRef<HTMLInputElement>(null);
  const [currentInvoiceIndex, setCurrentInvoiceIndex] = useState<number | null>(
    null
  );
  const [currentPurchaseId, setCurrentPurchaseId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"edit" | "view">("edit");
  const [toast, setToast] = useState<string | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const globalImeis = getGlobalImeis();

  useEffect(() => {
    fetch("/api/suppliers")
      .then((r) => r.json())
      .then((data) => setSuppliers(Array.isArray(data) ? data : []))
      .catch(() => setSuppliers([]));
  }, []);
  useEffect(() => {
    fetch("/api/variants")
      .then((r) => r.json())
      .then((data) => setVariants(Array.isArray(data) ? data : []))
      .catch(() => setVariants([]));
  }, []);

  useEffect(() => {
    const variantId = searchParams.get("variantId");
    const quantity = searchParams.get("quantity");
    if (
      appliedReorderParams.current ||
      !variantId ||
      !quantity ||
      variants.length === 0
    ) {
      return;
    }
    const vId = Number(variantId);
    const qty = Math.max(1, Math.floor(Number(quantity) || 0));
    const v = variants.find((x) => x.id === vId);
    if (!v) return;
    appliedReorderParams.current = true;
    setProductLines((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        variantId: vId,
        variantDisplay: `${v.product.name} — ${v.sku}`,
        modelName: v.product.name,
        purchasePrice: v.defaultPurchasePrice,
        quantity: qty,
        imeis: [],
        condition: "New" as Condition,
        warrantyDays: 0,
        boxStatus: false,
      },
    ]);
    router.replace("/purchase", { scroll: false });
  }, [variants, searchParams, router]);
  const validPurchases = useMemo(
    () => purchases.filter((p) => !p.isCancelled),
    [purchases]
  );
  const currentPurchase = useMemo(() => {
    if (currentPurchaseId) {
      return purchases.find((p) => p.id === currentPurchaseId) ?? null;
    }
    if (
      currentInvoiceIndex !== null &&
      currentInvoiceIndex >= 0 &&
      currentInvoiceIndex < validPurchases.length
    ) {
      return validPurchases[currentInvoiceIndex];
    }
    return null;
  }, [purchases, currentPurchaseId, currentInvoiceIndex, validPurchases]);

  const invoiceStatus: InvoiceStatus = useMemo(() => {
    if (!currentPurchase) return "draft";
    return currentPurchase.isCancelled ? "cancelled" : "saved";
  }, [currentPurchase]);

  const isReadOnly = invoiceStatus !== "draft";

  const nextInvoiceNumber = useMemo(
    () => getNextInvoiceNumber(purchases),
    [purchases]
  );

  useEffect(() => {
    if (!invoiceNumber && !isReadOnly) {
      setInvoiceNumber(nextInvoiceNumber);
    }
  }, [nextInvoiceNumber, isReadOnly]);

  useEffect(() => {
    if (currentInvoiceIndex !== null && validPurchases[currentInvoiceIndex]) {
      setCurrentPurchaseId(validPurchases[currentInvoiceIndex].id);
    }
  }, [currentInvoiceIndex, validPurchases]);

  useEffect(() => {
    if (currentPurchase && isReadOnly) {
      setSupplier(currentPurchase.supplierId ?? "");
      setInvoiceNumber(currentPurchase.invoiceNumber ?? "");
      setDate(currentPurchase.date ?? new Date().toISOString().split("T")[0]);
      setPaidAmount(String(currentPurchase.paidAmount ?? 0));
      setPaymentMethod(currentPurchase.paymentMethod ?? "Cash");
      setProductLines(
        (currentPurchase.productLines ?? []).map((pl) => ({
          id: pl.id,
          variantId: pl.variantId ?? 0,
          variantDisplay: pl.variantDisplay ?? pl.modelName ?? "",
          modelName: pl.modelName ?? "",
          purchasePrice: pl.purchasePrice ?? 0,
          quantity: pl.quantity ?? 0,
          imeis: pl.imeis ?? [],
          condition: pl.condition ?? "New",
          warrantyDays: pl.warrantyDays ?? 0,
          boxStatus: pl.boxStatus ?? false,
        }))
      );
    }
  }, [currentPurchase?.id, isReadOnly]);

  const totalAmount = useMemo(
    () =>
      productLines.reduce(
        (sum, p) =>
          sum + toSafeFloat(p.purchasePrice) * toSafeInt(p.quantity),
        0
      ),
    [productLines]
  );

  const addProductLine = () => {
    setProductLines((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        variantId: 0,
        variantDisplay: "",
        purchasePrice: 0,
        quantity: 0,
        imeis: [],
        condition: "New" as Condition,
        warrantyDays: 0,
        boxStatus: false,
      },
    ]);
  };

  const removeProductLine = (id: string) => {
    setProductLines((prev) => prev.filter((p) => p.id !== id));
    if (imeiPopupRowId === id) {
      setImeiPopupRowId(null);
      setImeiInput("");
      setImeiError("");
      setEditingIndex(null);
      setEditImeiValue("");
    }
  };

  const updateProductLine = (
    id: string,
    field: keyof ProductLineForm,
    value: string | number | boolean
  ) => {
    setProductLines((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        return { ...p, [field]: value };
      })
    );
  };

  const openImeiPopup = (rowId: string) => {
    setImeiPopupRowId(rowId);
    setImeiInput("");
    setImeiError("");
    setEditingIndex(null);
    setEditImeiValue("");
  };

  useEffect(() => {
    if (imeiPopupRowId) {
      imeiInputRef.current?.focus();
    }
  }, [imeiPopupRowId]);

  useEffect(() => {
    const paid = toSafeFloat(paidAmount);
    if (totalAmount > 0 && paid > totalAmount) {
      setPaidAmount((Number.isFinite(totalAmount) ? totalAmount : 0).toFixed(2));
    }
  }, [totalAmount, paidAmount]);

  const closeImeiPopup = () => {
    setImeiPopupRowId(null);
    setImeiInput("");
    setImeiError("");
    setEditingIndex(null);
    setEditImeiValue("");
  };

  const getCurrentRow = () => {
    if (!imeiPopupRowId) return null;
    return productLines.find((p) => p.id === imeiPopupRowId) ?? null;
  };

  const getCurrentRowImeis = (): string[] => {
    const row = getCurrentRow();
    return row?.imeis ?? [];
  };

  const setCurrentRowImeis = (imeis: string[]) => {
    if (!imeiPopupRowId) return;
    setProductLines((prev) =>
      prev.map((p) =>
        p.id === imeiPopupRowId
          ? { ...p, imeis, quantity: imeis.length }
          : p
      )
    );
  };

  const tryAddImei = (value?: string): boolean => {
    const trimmed = (value ?? imeiInput).replace(/\s/g, "");
    setImeiError("");

    const current = getCurrentRowImeis();

    if (!trimmed) return false;
    if (trimmed.length !== 15) {
      setImeiError("IMEI must be exactly 15 digits.");
      return false;
    }
    if (!/^\d+$/.test(trimmed)) {
      setImeiError("IMEI must contain only numbers.");
      return false;
    }
    if (current.includes(trimmed)) {
      setImeiError("Duplicate IMEI. This IMEI is already added.");
      return false;
    }
    if (globalImeis.has(trimmed)) {
      setImeiError("IMEI already exists in system.");
      return false;
    }

    const newImeis = [...current, trimmed];
    setCurrentRowImeis(newImeis);
    setImeiInput("");
    requestAnimationFrame(() => imeiInputRef.current?.focus());
    return true;
  };

  const updateImei = (index: number) => {
    const trimmed = editImeiValue.replace(/\s/g, "");
    if (trimmed.length !== 15 || !/^\d+$/.test(trimmed)) return;
    const current = getCurrentRowImeis();
    if (current.some((imei, i) => i !== index && imei === trimmed)) return;
    if (globalImeis.has(trimmed)) {
      setImeiError("IMEI already exists in system.");
      return;
    }

    const updated = current.map((item, i) => (i === index ? trimmed : item));
    setCurrentRowImeis(updated);
    setEditingIndex(null);
    setEditImeiValue("");
    setImeiError("");
  };

  const deleteImei = (index: number) => {
    const current = getCurrentRowImeis();
    setCurrentRowImeis(current.filter((_, i) => i !== index));
    if (editingIndex === index) {
      setEditingIndex(null);
      setEditImeiValue("");
    } else if (editingIndex !== null && editingIndex > index) {
      setEditingIndex(editingIndex - 1);
    }
  };

  const handleScanImei = () => {
    const current = getCurrentRowImeis();
    let newImei = generateRandomIMEI();
    let attempts = 0;
    while ((current.includes(newImei) || globalImeis.has(newImei)) && attempts < 100) {
      newImei = generateRandomIMEI();
      attempts++;
    }
    if (!globalImeis.has(newImei)) {
      const newImeis = [...current, newImei];
      setCurrentRowImeis(newImeis);
    }
    setImeiError("");
  };

  const paid = toSafeFloat(paidAmount);
  const dueAmount = Math.max(0, totalAmount - paid);

  const allRowsValid =
    productLines.length > 0 &&
    productLines.every((p) => {
      const qty = toSafeInt(p.quantity, p.imeis?.length ?? 0);
      const price = toSafeFloat(p.purchasePrice);
      const imeiCount = p.imeis?.length ?? 0;
      const bulkMode = imeiCount === 0;
      const imeiMode = imeiCount > 0 && imeiCount === qty;
      return (
        qty > 0 &&
        price > 0 &&
        (p.variantId ?? 0) > 0 &&
        (bulkMode || (imeiMode && (p.imeis ?? []).every(isValidIMEI)))
      );
    });

  const paidValid = paid <= totalAmount;
  const noDuplicateImeisWithinRow = productLines.every((p) => {
    const rowImeis = new Set((p.imeis ?? []).filter(Boolean));
    return rowImeis.size === (p.imeis ?? []).filter(Boolean).length;
  });
  const allImeis = productLines.flatMap((p) => (p.imeis ?? []).filter(Boolean));
  const noDuplicateImeisAcrossRows =
    new Set(allImeis).size === allImeis.length;
  const noDuplicateImeis = noDuplicateImeisWithinRow && noDuplicateImeisAcrossRows;

  const canSave =
    !!supplier &&
    productLines.length >= 1 &&
    allRowsValid &&
    paidValid &&
    noDuplicateImeis;

  const getValidationError = (): string | null => {
    if (!supplier) return "Please select a supplier.";
    if (productLines.length < 1) return "At least one product line is required.";
    for (let i = 0; i < productLines.length; i++) {
      const p = productLines[i];
      const qty = toSafeInt(p.quantity, p.imeis?.length ?? 0);
      const price = toSafeFloat(p.purchasePrice);
      const imeiCount = p.imeis?.length ?? 0;
      if (qty <= 0) return `Product line ${i + 1}: Quantity must be greater than 0.`;
      if (price <= 0) return `Product line ${i + 1}: Price must be greater than 0.`;
      if (!(p.variantId ?? 0)) return `Product line ${i + 1}: Select a product variant.`;
      if (imeiCount > 0) {
        if (imeiCount !== qty) return `Product line ${i + 1}: IMEI count must equal quantity (got ${imeiCount}, need ${qty}).`;
        const invalidImei = (p.imeis ?? []).find((imei) => !isValidIMEI(imei));
        if (invalidImei) return `Product line ${i + 1}: Invalid IMEI (must be 15 digits).`;
      }
    }
    if (!noDuplicateImeis) return "Duplicate IMEI numbers are not allowed (same IMEI cannot appear in multiple rows).";
    if (paid > totalAmount) return "Paid amount cannot exceed total.";
    return null;
  };

  const handleSave = async () => {
    if (isSaving) return;
    const err = getValidationError();
    if (err) {
      alert(err);
      return;
    }
    setIsSaving(true);
    try {
      const supplierName = suppliers.find((s) => s.id === supplier)?.name ?? supplier;
      const invNum = invoiceNumber || nextInvoiceNumber;
      const productLinesPayload = productLines.map((pl) => {
        const v = variants.find((x) => x.id === pl.variantId);
        return {
          id: pl.id,
          variantId: pl.variantId ?? 0,
          variantDisplay: pl.variantDisplay ?? (v ? `${v.product.name} (${v.sku})` : ""),
          purchasePrice: toSafeFloat(pl.purchasePrice),
          quantity: toSafeInt(pl.quantity, pl.imeis?.length ?? 0),
          imeis: pl.imeis ?? [],
          condition: pl.condition ?? "New",
          warrantyDays: toSafeInt(pl.warrantyDays),
          boxStatus: pl.boxStatus ?? false,
        };
      });

      const res = await fetch("/api/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          supplierId: supplier,
          invoiceNumber: invNum,
          date,
          productLines: productLinesPayload,
          paidAmount: paid,
          paymentMethod,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const msg = data.error ?? "Failed to save purchase";
        setErrorToast(msg);
        setTimeout(() => setErrorToast(null), 6000);
        throw new Error(msg);
      }

      const newId = savePurchase({
        supplierId: supplier,
        supplierName,
        invoiceNumber: invNum,
        date,
        productLines: productLinesPayload,
        paidAmount: paid,
        paymentMethod,
      });
      setCurrentPurchaseId(newId);
      setCurrentInvoiceIndex(validPurchases.length);
      setViewMode("view");
      setToast("Purchase Saved Successfully");
      window.scrollTo({ top: 0, behavior: "smooth" });
      setTimeout(() => setToast(null), 3000);
    } catch (e) {
      if (!errorToast) {
        setErrorToast(e instanceof Error ? e.message : "Failed to save purchase");
        setTimeout(() => setErrorToast(null), 6000);
      }
    } finally {
      setTimeout(() => setIsSaving(false), 800);
    }
  };

  const handleNewInvoice = () => {
    setViewMode("edit");
    setCurrentInvoiceIndex(null);
    setCurrentPurchaseId(null);
    setSupplier("");
    setInvoiceNumber("");
    setDate(new Date().toISOString().split("T")[0]);
    setPaidAmount("");
    setPaymentMethod("Cash");
    setProductLines([]);
    setImeiPopupRowId(null);
  };

  const handleCancelInvoice = () => {
    if (!currentPurchase || currentPurchase.isCancelled) return;
    cancelPurchase(currentPurchase.id);
    setCurrentInvoiceIndex(null);
  };

  const handleViewInvoice = () => {
    if (currentPurchase) {
      setViewMode("view");
    }
  };

  const handleEdit = () => {
    setViewMode("edit");
  };

  const handlePrint = () => {
    window.print();
  };

  const handleBackInvoice = () => {
    if (currentInvoiceIndex !== null && currentInvoiceIndex > 0) {
      setCurrentInvoiceIndex(currentInvoiceIndex - 1);
    }
  };

  const handleNextInvoice = () => {
    if (
      currentInvoiceIndex !== null &&
      currentInvoiceIndex < validPurchases.length - 1
    ) {
      setCurrentInvoiceIndex(currentInvoiceIndex + 1);
    }
  };

  const totalUnits = productLines.reduce(
    (sum, p) => sum + toSafeInt(p.quantity),
    0
  );

  return (
    <div className="max-w-6xl space-y-6">
      {toast && (
        <div
          className="fixed top-4 right-4 z-50 px-4 py-3 rounded-lg bg-emerald-600 text-white text-sm font-medium shadow-lg toast-enter"
          role="status"
        >
          {toast}
        </div>
      )}
      {errorToast && (
        <div
          className="fixed top-4 right-4 z-50 px-4 py-3 rounded-lg bg-rose-600 text-white text-sm font-medium shadow-lg max-w-md"
          role="alert"
        >
          {errorToast}
        </div>
      )}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h2 className="text-lg font-semibold text-slate-900">
          Purchase Invoice
        </h2>
        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={handleBackInvoice}
            disabled={
              invoiceStatus === "cancelled" ||
              currentInvoiceIndex === null ||
              currentInvoiceIndex <= 0 ||
              validPurchases.length === 0
            }
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium"
          >
            ← Back
          </button>
          <button
            type="button"
            onClick={handleNextInvoice}
            disabled={
              invoiceStatus === "cancelled" ||
              currentInvoiceIndex === null ||
              currentInvoiceIndex >= validPurchases.length - 1 ||
              validPurchases.length === 0
            }
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium"
          >
            Next →
          </button>
          <button
            type="button"
            onClick={handleNewInvoice}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium"
          >
            New Invoice
          </button>
          {viewMode === "view" && (
            <>
              <button
                type="button"
                onClick={handleEdit}
                className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium"
              >
                Edit
              </button>
              {currentPurchase && (
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800 text-sm font-medium"
                >
                  Print
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* View Mode - Invoice Paper */}
      {viewMode === "view" && (
        currentPurchase ? (
          <div className="flex justify-center py-8">
            <InvoicePaperView
              purchase={currentPurchase}
              onEdit={handleEdit}
              onPrint={handlePrint}
              showActions={true}
            />
          </div>
        ) : (
          <div className="flex justify-center py-16">
            <p className="text-slate-500 text-sm">No invoice selected</p>
          </div>
        )
      )}

      {/* Edit Mode - Form */}
      {viewMode === "edit" && (
        <>
      {/* Top Section */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        {invoiceStatus === "saved" && (
          <div className="mb-4 flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleViewInvoice}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium"
            >
              View Invoice
            </button>
            <button
              type="button"
              onClick={handleCancelInvoice}
              className="px-3 py-1.5 rounded-lg border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 text-sm font-medium"
            >
              Cancel Invoice
            </button>
          </div>
        )}
        {invoiceStatus === "cancelled" && (
          <div className="mb-4">
            <span className="inline-flex px-2.5 py-1 rounded text-xs font-medium bg-rose-100 text-rose-800">
              Cancelled
            </span>
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1.5">
              Supplier
            </label>
            <select
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              disabled={isReadOnly}
              className={inputBase}
            >
              <option value="">Select supplier</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <label className="text-sm font-medium text-slate-600">
                Invoice Number
              </label>
              {invoiceStatus === "draft" && (
                <span className="inline-flex px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-800">
                  Draft
                </span>
              )}
              {invoiceStatus === "saved" && (
                <span className="inline-flex px-2 py-0.5 rounded text-xs font-medium bg-emerald-100 text-emerald-800">
                  Saved
                </span>
              )}
              {invoiceStatus === "cancelled" && (
                <span className="inline-flex px-2 py-0.5 rounded text-xs font-medium bg-rose-100 text-rose-800">
                  Cancelled
                </span>
              )}
            </div>
            <input
              type="text"
              value={invoiceNumber || nextInvoiceNumber}
              readOnly
              className={`${inputBase} bg-slate-50 cursor-not-allowed text-slate-500`}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1.5">
              Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              disabled={isReadOnly}
              className={inputBase}
            />
          </div>
        </div>
      </div>

      {/* Product Lines */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-700">
            Product Lines
          </h3>
          <button
            type="button"
            onClick={addProductLine}
            disabled={isReadOnly}
            className="px-3 py-1.5 text-sm font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            + Add Product Line
          </button>
        </div>

        {productLines.length === 0 ? (
          <div className="px-6 py-12 text-center text-slate-500 text-sm">
            No product lines. Click &quot;+ Add Product Line&quot; to add one.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="text-left px-4 py-3 font-medium text-slate-600 w-8">#</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-600">Variant</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-600 w-24">Condition</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-600 w-20">Warranty</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-600 w-16">Box</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-600 w-28">Price</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-600 w-24">Qty</th>
                  <th className="text-left px-4 py-3 font-medium text-slate-600 w-28">IMEI</th>
                  <th className="text-right px-4 py-3 font-medium text-slate-600 w-20">Actions</th>
                </tr>
              </thead>
              <tbody>
                {productLines.map((line, idx) => {
                  const imeiValid = line.imeis.every(isValidIMEI);
                  const hasError =
                    line.imeis.length > 0 && !imeiValid;

                  return (
                    <React.Fragment key={line.id}>
                    <tr
                      key={line.id}
                      className={`border-b border-slate-100 ${hasError ? "bg-rose-50/30" : ""}`}
                    >
                      <td className="px-4 py-3 text-slate-500">{idx + 1}</td>
                      <td className="px-4 py-3">
                        <select
                          value={line.variantId ?? 0}
                          onChange={(e) => {
                            const vId = Number(e.target.value);
                            const v = variants.find((x) => x.id === vId);
                            setProductLines((prev) =>
                              prev.map((p) =>
                                p.id !== line.id
                                  ? p
                                  : {
                                      ...p,
                                      variantId: vId,
                                      variantDisplay: v ? `${v.product.name} (${v.sku})` : "",
                                      purchasePrice: v ? v.defaultPurchasePrice : p.purchasePrice,
                                    }
                              )
                            );
                          }}
                          disabled={isReadOnly}
                          className={`${inputBase} py-2 min-w-[180px]`}
                        >
                          <option value={0}>Select variant</option>
                          {variants.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.product.name} — {v.sku}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={line.condition}
                          onChange={(e) =>
                            updateProductLine(
                              line.id,
                              "condition",
                              e.target.value as Condition
                            )
                          }
                          disabled={isReadOnly}
                          className={`${inputBase} w-32 h-11`}
                        >
                          <option value="New">New</option>
                          <option value="Used">Used</option>
                          <option value="Refurbished">Refurbished</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={
                            Number.isFinite(line.warrantyDays)
                              ? line.warrantyDays
                              : ""
                          }
                          onChange={(e) =>
                            updateProductLine(
                              line.id,
                              "warrantyDays",
                              toSafeInt(e.target.value.replace(/\D/g, ""))
                            )
                          }
                          disabled={isReadOnly}
                          placeholder="0"
                          className={`${inputBase} py-2 w-16`}
                        />
                      </td>
                      <td className="px-4 py-3 align-middle">
                        <div className="flex items-center h-10">
                          <input
                            type="checkbox"
                            checked={line.boxStatus}
                            onChange={(e) =>
                              updateProductLine(line.id, "boxStatus", e.target.checked)
                            }
                            disabled={isReadOnly}
                            className="w-6 h-6 rounded border-slate-300 accent-slate-700 cursor-pointer"
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={
                            Number.isFinite(line.purchasePrice)
                              ? line.purchasePrice
                              : ""
                          }
                          disabled={isReadOnly}
                          onChange={(e) => {
                            const val = e.target.value.replace(
                              /[^\d.]/g,
                              ""
                            );
                            const parts = val.split(".");
                            const filtered =
                              parts.length > 1
                                ? `${parts[0]}.${parts[1].slice(0, 2)}`
                                : val;
                            updateProductLine(
                              line.id,
                              "purchasePrice",
                              toSafeFloat(filtered || undefined)
                            );
                          }}
                          placeholder="0.00"
                          className={`${inputBase} py-2`}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min="0"
                          value={line.quantity || (line.imeis?.length ?? 0) || ""}
                          onChange={(e) => {
                            const v = toSafeInt(e.target.value, 0);
                            updateProductLine(line.id, "quantity", v);
                          }}
                          disabled={isReadOnly}
                          title="Quantity (or add IMEIs for IMEI-tracked)"
                          className={`${inputBase} w-16 py-2 text-center`}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => openImeiPopup(line.id)}
                          disabled={isReadOnly}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Add IMEI
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => removeProductLine(line.id)}
                          disabled={isReadOnly}
                          className="p-1.5 rounded text-rose-500 hover:bg-rose-50 disabled:opacity-50 disabled:cursor-not-allowed"
                          title="Remove row"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </td>
                    </tr>
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Payment & Totals */}
      {productLines.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1.5">
                Paid Amount
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={paidAmount}
                onChange={(e) => {
                  const val = toSafeFloat(e.target.value);
                  const max = Number.isFinite(totalAmount) ? totalAmount : 0;
                  setPaidAmount(
                    String(max > 0 ? Math.min(val, max) : val)
                  );
                }}
                disabled={isReadOnly}
                placeholder="0.00"
                className={`${inputBase} ${!paidValid ? "border-rose-300" : ""}`}
              />
              {!paidValid && (
                <p className="text-xs text-rose-600 mt-1">Paid cannot exceed total</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1.5">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as PaymentMethod)
                }
                disabled={isReadOnly}
                className={inputBase}
              >
                <option value="Cash">Cash</option>
                <option value="Bank">Bank</option>
                <option value="Credit">Credit</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1.5">
                Total Amount
              </label>
              <p className="px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 rounded-lg">
                {(Number.isFinite(totalAmount) ? totalAmount : 0).toFixed(2)}
              </p>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1.5">
                Due Amount
              </label>
              <p className="px-3 py-2 text-sm font-semibold text-slate-800 bg-slate-50 rounded-lg">
                {(Number.isFinite(dueAmount) ? dueAmount : 0).toFixed(2)}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="text-sm text-slate-500">
              Total Units: <strong className="text-slate-800">{totalUnits}</strong>
            </span>
            {invoiceStatus === "draft" && (
              <button
                type="button"
                onClick={handleSave}
                disabled={!canSave || isSaving}
                className="px-6 py-2.5 text-sm font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isSaving ? "Saving..." : "Save Purchase"}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Saved Purchases List */}
      {purchases.filter((p) => !p.isCancelled).length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <h3 className="px-6 py-4 border-b border-slate-200 text-sm font-semibold text-slate-700">
            Saved Purchases
          </h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 font-medium text-slate-600">Invoice</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Date</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Supplier</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Total</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Due</th>
                <th className="text-center px-4 py-3 font-medium text-slate-600">Status</th>
                <th className="text-center px-4 py-3 font-medium text-slate-600">Lock</th>
                <th className="text-right px-4 py-3 font-medium text-slate-600">Action</th>
              </tr>
            </thead>
            <tbody>
              {purchases
                .filter((p) => !p.isCancelled)
                .map((p) => (
                  <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                    <td className="px-4 py-3 font-medium text-slate-800">{p.invoiceNumber}</td>
                    <td className="px-4 py-3 text-slate-600">{p.date}</td>
                    <td className="px-4 py-3 text-slate-600">{p.supplierName}</td>
                    <td className="px-4 py-3 text-right text-slate-800">
                      {(p.totalAmount ?? 0).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-800">
                      {(p.dueAmount ?? 0).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="inline-flex px-2 py-0.5 rounded text-xs font-medium bg-slate-200 text-slate-700">
                        Locked
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => cancelPurchase(p.id)}
                        className="text-xs font-medium text-rose-600 hover:text-rose-700 hover:underline"
                      >
                        Cancel Purchase
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {/* IMEI Popup */}
      {imeiPopupRowId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/30"
            onClick={closeImeiPopup}
            aria-hidden="true"
          />
          <div
            className="relative w-full max-w-md rounded-xl bg-white shadow-xl border border-slate-200 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h4 className="text-sm font-semibold text-slate-800">Add IMEI</h4>
                {getCurrentRow() && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    {getCurrentRowImeis().length} IMEI(s) · Quantity auto-updates
                  </p>
                )}
              </div>
              <button
                onClick={closeImeiPopup}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                aria-label="Close"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  ref={imeiInputRef}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={15}
                  value={imeiInput}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, "");
                    setImeiInput(val);
                    setImeiError("");
                    if (val.length === 15) tryAddImei(val);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      tryAddImei();
                    }
                  }}
                  placeholder="Enter 15-digit IMEI or scan"
                  className={`flex-1 ${inputBase} ${imeiError ? "border-rose-300" : ""} disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-slate-50`}
                />
                <button
                  type="button"
                  onClick={handleScanImei}
                  className="px-3 py-2 text-sm font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shrink-0"
                >
                  Scan
                </button>
              </div>
              {imeiError && <p className="text-xs text-rose-600">{imeiError}</p>}

              {getCurrentRowImeis().length > 0 && (
                <div className="border border-slate-200 rounded-lg overflow-hidden max-h-48 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200">
                        <th className="text-left px-3 py-2 font-medium text-slate-600 w-8">#</th>
                        <th className="text-left px-3 py-2 font-medium text-slate-600">IMEI</th>
                        <th className="text-right px-3 py-2 font-medium text-slate-600 w-16">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {getCurrentRowImeis().map((imei, index) => (
                        <tr
                          key={`${imei}-${index}`}
                          className={`border-b border-slate-100 last:border-0 ${
                            !isValidIMEI(imei) ? "bg-rose-50/50" : ""
                          }`}
                        >
                          <td className="px-3 py-2 text-slate-500">{index + 1}</td>
                          <td className="px-3 py-2">
                            {editingIndex === index ? (
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={15}
                                value={editImeiValue}
                                onChange={(e) =>
                                  setEditImeiValue(e.target.value.replace(/\D/g, ""))
                                }
                                className={`${inputBase} py-1.5 text-sm`}
                                autoFocus
                              />
                            ) : (
                              <span
                                className={
                                  !isValidIMEI(imei)
                                    ? "text-rose-600"
                                    : "text-slate-800 font-mono text-xs"
                                }
                              >
                                {imei}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {editingIndex === index ? (
                              <button
                                type="button"
                                onClick={() => updateImei(index)}
                                disabled={
                                  editImeiValue.length !== 15 ||
                                  !/^\d+$/.test(editImeiValue) ||
                                  getCurrentRowImeis().some(
                                    (i, idx) => idx !== index && i === editImeiValue
                                  ) ||
                                  globalImeis.has(editImeiValue)
                                }
                                className="p-1.5 rounded text-emerald-600 hover:bg-emerald-50 disabled:opacity-50"
                                title="Save"
                              >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingIndex(index);
                                    setEditImeiValue(imei);
                                    setImeiError("");
                                  }}
                                  className="p-1.5 rounded text-slate-500 hover:bg-slate-100"
                                  title="Edit"
                                >
                                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                  </svg>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteImei(index)}
                                  className="p-1.5 rounded text-rose-500 hover:bg-rose-50 ml-1"
                                  title="Delete"
                                >
                                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                  </svg>
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}

export default function PurchasePage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-[60vh]">
        <span className="text-slate-500">Loading…</span>
      </div>
    }>
      <PurchasePageContent />
    </Suspense>
  );
}
