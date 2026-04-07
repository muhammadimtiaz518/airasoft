"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

const inputBase =
  "w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-200 focus:border-slate-300";

const PURCHASE_TYPES = [
  { value: "DIRECT_PURCHASE", label: "Direct Purchase" },
  { value: "EXCHANGE", label: "Exchange" },
  { value: "CONSIGNMENT", label: "Consignment" },
];

const CONDITIONS = ["Good", "Average", "Fair", "Poor"];

export default function UsedPhoneIntakePage() {
  const [seller, setSeller] = useState({
    name: "",
    fatherName: "",
    phone: "",
    cnic: "",
    address: "",
    city: "",
  });
  const [phone, setPhone] = useState({
    brand: "",
    model: "",
    storage: "",
    color: "",
    imei1: "",
    imei2: "",
    batteryHealth: "",
    condition: "Good",
    purchasePrice: "",
    expectedSalePrice: "",
    purchaseType: "DIRECT_PURCHASE",
    notes: "",
  });
  const [imeiWarning, setImeiWarning] = useState<string | null>(null);
  const [checkingImei, setCheckingImei] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const [allowStaffPurchase, setAllowStaffPurchase] = useState(false);
  const [staffPurchase, setStaffPurchase] = useState(false);

  useEffect(() => {
    fetch("/api/settings", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : {}))
      .then((s: { staffPermissions?: { allowStaffUsedPhonePurchase?: boolean } }) =>
        setAllowStaffPurchase(!!s?.staffPermissions?.allowStaffUsedPhonePurchase)
      )
      .catch(() => {});
  }, []);

  const checkImei = async (imei: string) => {
    if (!imei || imei.length < 15) {
      setImeiWarning(null);
      return;
    }
    setCheckingImei(true);
    setImeiWarning(null);
    try {
      const res = await fetch("/api/used-phones/imei-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ imei }),
      });
      const data = await res.json();
      if (data.blacklisted) {
        setImeiWarning(data.warning || "This IMEI is reported stolen.");
      }
    } catch {
      setImeiWarning(null);
    } finally {
      setCheckingImei(false);
    }
  };

  const handleImei1Blur = () => {
    checkImei(phone.imei1);
  };

  const fetchAIPrice = async () => {
    const b = phone.brand.trim();
    const m = phone.model.trim();
    if (!b || !m) {
      setAiSuggestion(null);
      return;
    }
    try {
      const res = await fetch("/api/used-phones/ai-price?brand=" + encodeURIComponent(b) + "&model=" + encodeURIComponent(m), {
        credentials: "include",
      });
      const data = await res.json();
      setAiSuggestion(data.message || null);
    } catch {
      setAiSuggestion(null);
    }
  };

  const handleBrandModelBlur = () => {
    fetchAIPrice();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.brand || !phone.model || !phone.imei1 || !phone.condition || !phone.purchasePrice || !phone.expectedSalePrice) {
      setToast({ message: "Fill required fields: brand, model, IMEI, condition, prices", type: "error" });
      return;
    }
    const price = parseFloat(phone.purchasePrice) || 0;
    const expected = parseFloat(phone.expectedSalePrice) || 0;
    if (price <= 0 || expected <= 0) {
      setToast({ message: "Prices must be positive", type: "error" });
      return;
    }
    if (imeiWarning) {
      setToast({ message: "Cannot add blacklisted IMEI", type: "error" });
      return;
    }

    setSaving(true);
    setToast(null);
    try {
      const sellerData =
        seller.name && seller.phone && seller.cnic
          ? {
              name: seller.name,
              fatherName: seller.fatherName || undefined,
              phone: seller.phone,
              cnic: seller.cnic,
              address: seller.address || undefined,
              city: seller.city || undefined,
            }
          : undefined;

      const res = await fetch("/api/used-phones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ...phone,
          purchasePrice: price,
          expectedSalePrice: expected,
          seller: sellerData,
          staffPurchase: allowStaffPurchase && staffPurchase,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to add used phone");
      setToast({ message: "Used phone added successfully", type: "success" });
      setPhone({
        brand: "",
        model: "",
        storage: "",
        color: "",
        imei1: "",
        imei2: "",
        batteryHealth: "",
        condition: "Good",
        purchasePrice: "",
        expectedSalePrice: "",
        purchaseType: "DIRECT_PURCHASE",
        notes: "",
      });
      setSeller({ name: "", fatherName: "", phone: "", cnic: "", address: "", city: "" });
      setImeiWarning(null);
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : "Failed to add used phone",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/used-phones" className="text-slate-500 hover:text-slate-700">
            ← Used Phones
          </Link>
          <h2 className="text-lg font-semibold text-slate-900">Used Phone Intake</h2>
        </div>
      </div>

      {toast && (
        <div
          className={`rounded-lg px-4 py-3 text-sm ${
            toast.type === "success" ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800"
          }`}
        >
          {toast.message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="max-w-2xl space-y-8">
        {allowStaffPurchase && (
          <div className="rounded-lg border border-slate-200 bg-amber-50/50 p-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={staffPurchase}
                onChange={(e) => setStaffPurchase(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span className="text-sm font-medium text-slate-700">Staff Purchase (record as my intake)</span>
            </label>
            <p className="text-xs text-slate-500 mt-1">When checked, this intake is recorded under your staff account.</p>
          </div>
        )}

        <section className="rounded-lg border border-slate-200 bg-slate-50/50 p-6">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">Customer Details (Seller)</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Name *</label>
              <input
                type="text"
                value={seller.name}
                onChange={(e) => setSeller((s) => ({ ...s, name: e.target.value }))}
                className={inputBase}
                placeholder="Full name"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Father Name</label>
              <input
                type="text"
                value={seller.fatherName}
                onChange={(e) => setSeller((s) => ({ ...s, fatherName: e.target.value }))}
                className={inputBase}
                placeholder="Father's name"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Phone *</label>
              <input
                type="text"
                value={seller.phone}
                onChange={(e) => setSeller((s) => ({ ...s, phone: e.target.value }))}
                className={inputBase}
                placeholder="03xxxxxxxxx"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">CNIC *</label>
              <input
                type="text"
                value={seller.cnic}
                onChange={(e) => setSeller((s) => ({ ...s, cnic: e.target.value }))}
                className={inputBase}
                placeholder="35201-xxxxxxx-x"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-600 mb-1">Address</label>
              <input
                type="text"
                value={seller.address}
                onChange={(e) => setSeller((s) => ({ ...s, address: e.target.value }))}
                className={inputBase}
                placeholder="Full address"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">City</label>
              <input
                type="text"
                value={seller.city}
                onChange={(e) => setSeller((s) => ({ ...s, city: e.target.value }))}
                className={inputBase}
                placeholder="City"
              />
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-2">Required for legal record. Name, Phone, CNIC needed for seller verification.</p>
        </section>

        <section className="rounded-lg border border-slate-200 bg-slate-50/50 p-6">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">Phone Details</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Brand *</label>
              <input
                type="text"
                value={phone.brand}
                onChange={(e) => setPhone((p) => ({ ...p, brand: e.target.value }))}
                onBlur={handleBrandModelBlur}
                className={inputBase}
                placeholder="Samsung, Apple, etc."
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Model *</label>
              <input
                type="text"
                value={phone.model}
                onChange={(e) => setPhone((p) => ({ ...p, model: e.target.value }))}
                onBlur={handleBrandModelBlur}
                className={inputBase}
                placeholder="e.g. iPhone 12"
                required
              />
            </div>
            {aiSuggestion && (
              <div className="md:col-span-2 rounded-lg bg-slate-100 border border-slate-200 px-4 py-3 text-sm text-slate-700">
                AI Suggestion: {aiSuggestion}
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Storage</label>
              <input
                type="text"
                value={phone.storage}
                onChange={(e) => setPhone((p) => ({ ...p, storage: e.target.value }))}
                className={inputBase}
                placeholder="128GB, 256GB"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Color</label>
              <input
                type="text"
                value={phone.color}
                onChange={(e) => setPhone((p) => ({ ...p, color: e.target.value }))}
                className={inputBase}
                placeholder="Black, Blue"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">IMEI 1 *</label>
              <input
                type="text"
                value={phone.imei1}
                onChange={(e) => setPhone((p) => ({ ...p, imei1: e.target.value }))}
                onBlur={handleImei1Blur}
                className={`${inputBase} ${imeiWarning ? "border-rose-500 bg-rose-50" : ""}`}
                placeholder="15 digits"
                maxLength={15}
                required
              />
              {checkingImei && <p className="text-xs text-slate-500 mt-1">Checking IMEI...</p>}
              {imeiWarning && <p className="text-sm text-rose-600 font-medium mt-1">{imeiWarning}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">IMEI 2</label>
              <input
                type="text"
                value={phone.imei2}
                onChange={(e) => setPhone((p) => ({ ...p, imei2: e.target.value }))}
                className={inputBase}
                placeholder="Dual SIM"
                maxLength={15}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Battery Health</label>
              <input
                type="text"
                value={phone.batteryHealth}
                onChange={(e) => setPhone((p) => ({ ...p, batteryHealth: e.target.value }))}
                className={inputBase}
                placeholder="85%"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Condition *</label>
              <select
                value={phone.condition}
                onChange={(e) => setPhone((p) => ({ ...p, condition: e.target.value }))}
                className={inputBase}
                required
              >
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-slate-50/50 p-6">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">Purchase Details</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Purchase Type *</label>
              <select
                value={phone.purchaseType}
                onChange={(e) => setPhone((p) => ({ ...p, purchaseType: e.target.value }))}
                className={inputBase}
              >
                {PURCHASE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Purchase Price *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={phone.purchasePrice}
                onChange={(e) => setPhone((p) => ({ ...p, purchasePrice: e.target.value }))}
                className={inputBase}
                placeholder="0.00"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-1">Expected Sale Price *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={phone.expectedSalePrice}
                onChange={(e) => setPhone((p) => ({ ...p, expectedSalePrice: e.target.value }))}
                className={inputBase}
                placeholder="0.00"
                required
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-600 mb-1">Notes</label>
              <textarea
                value={phone.notes}
                onChange={(e) => setPhone((p) => ({ ...p, notes: e.target.value }))}
                className={inputBase}
                rows={2}
                placeholder="Optional notes"
              />
            </div>
          </div>
        </section>

        <button
          type="submit"
          disabled={saving || !!imeiWarning}
          className="w-full py-3 rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {saving ? "Saving…" : "Add Used Phone"}
        </button>
      </form>
    </div>
  );
}
