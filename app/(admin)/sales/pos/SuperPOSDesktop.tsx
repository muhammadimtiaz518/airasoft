"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  QrCode,
  Package,
  Smartphone,
  Boxes,
  User,
  UserCircle,
  Truck,
  CreditCard,
  Banknote,
  Trash2,
  Plus,
  Minus,
  Receipt,
  ShoppingBag,
  RefreshCw,
  PlusCircle,
} from "lucide-react";
import { Scanner } from "@/components/POS/Scanner";
import { Cart, type CartItem } from "@/components/POS/Cart";
import { Customer } from "@/components/POS/Customer";
import { Exchange, type ExchangeData } from "@/components/POS/Exchange";
import { AIPricePanel } from "@/components/POS/AIPricePanel";
import { useStaffFeaturePermissions } from "@/components/staff/StaffFeaturePermissionsProvider";

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

type GridData = {
  smartphones: { inventoryId: number; variantId: number; productName: string; brandName: string; price: number; costPrice?: number; imei: string | null }[];
  accessories: { id: number; name: string; salePrice: number; purchasePrice: number; stockQuantity: number }[];
  bundles: { id: number; name: string; bundlePrice: number; items: { accessoryProductId: number; quantity: number; name: string; stockQuantity: number }[] }[];
  usedPhones: { id: number; label: string; imei1: string | null; expectedSalePrice: number; purchasePrice: number }[];
};

const ACCESSORY_QUICK = ["Charger", "Glass", "Back Cover", "Cable", "Airpods"];

export default function SuperPOSDesktop() {
  const router = useRouter();
  const { permissions, loading: permsLoading } = useStaffFeaturePermissions();
  const allowDiscount = !permissions || permissions.discount;
  const allowPriceView = !permissions || permissions.priceView;

  useEffect(() => {
    if (permsLoading) return;
    if (permissions && permissions.pos === false) {
      router.replace("/sales");
    }
  }, [permsLoading, permissions, router]);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerType, setCustomerType] = useState<"walk-in" | "customer" | "dealer">("walk-in");
  const [customerId, setCustomerId] = useState("");
  const [dealerId, setDealerId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [imeiInput, setImeiInput] = useState("");
  const [imeiLoading, setImeiLoading] = useState(false);
  const [exchange, setExchange] = useState<ExchangeData | null>(null);
  const [discount, setDiscount] = useState(0);
  const [completing, setCompleting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [walkInPhone, setWalkInPhone] = useState("");
  const [walkInName, setWalkInName] = useState("");
  const [customerPhoneOverride, setCustomerPhoneOverride] = useState("");
  const [activeCampaign, setActiveCampaign] = useState<{ fundPerSale: number } | null>(null);
  const [pendingAIItem, setPendingAIItem] = useState<{
    model: string;
    imei: string | null;
    variantId: number;
    inventoryId: number;
    cost: number;
    defaultPrice: number;
    brandName?: string;
  } | null>(null);
  const [gridData, setGridData] = useState<GridData | null>(null);
  const [gridSection, setGridSection] = useState<"smartphones" | "accessories" | "used" | "bundles">("smartphones");
  const [posAccessories, setPosAccessories] = useState<{
    products: { id: number; name: string; salePrice: number; purchasePrice?: number; stockQuantity: number }[];
    bundles: { id: number; name: string; bundlePrice: number; items: { accessoryProductId: number; quantity: number; name: string; stockQuantity: number }[] }[];
    suggested: { id: number; name: string; salePrice: number; stockQuantity: number }[];
  } | null>(null);
  const scanInputRef = useRef<HTMLInputElement>(null);
  const paymentPanelRef = useRef<HTMLDivElement>(null);
  const customerPanelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/lucky-draw/active", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => (d.enabled && d.campaign ? d.campaign : null))
      .then(setActiveCampaign)
      .catch(() => setActiveCampaign(null));
  }, []);

  const customerTypeParam = customerType === "dealer" ? "DEALER" : "WALK_IN";
  useEffect(() => {
    fetch(`/api/pos/grid?customerType=${customerTypeParam}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setGridData)
      .catch(() => setGridData(null));
  }, [customerTypeParam]);

  const cartBrand = cart.find((c) => !c.isAccessory && c.brand)?.brand ?? "";
  useEffect(() => {
    const url = cartBrand ? `/api/pos/accessories?brand=${encodeURIComponent(cartBrand)}` : "/api/pos/accessories";
    fetch(url, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setPosAccessories)
      .catch(() => setPosAccessories(null));
  }, [cartBrand]);

  const showToast = useCallback((message: string, type: "success" | "error") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const addPhoneToCart = useCallback(
    (item: { model: string; imei: string | null; variantId: number; inventoryId: number; cost: number; price: number; brand?: string }) => {
      setCart((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          model: item.model,
          imei: item.imei,
          price: item.price,
          cost: item.cost,
          profit: item.price - item.cost,
          variantId: item.variantId,
          inventoryId: item.inventoryId,
          brand: item.brand,
        },
      ]);
      showToast("Product added", "success");
      setPendingAIItem(null);
    },
    [showToast]
  );

  const handleSelectSearchResult = useCallback(
    (result: { type: string; item: Record<string, unknown> }) => {
      const { type, item } = result;
      if (type === "imei" || type === "phone") {
        const imei = item.imei as string;
        if (cart.some((c) => !c.isAccessory && c.imei === imei)) {
          showToast("Duplicate IMEI already in cart", "error");
          return;
        }
        const price = (item.price as number) ?? 0;
        const cost = (item.costPrice as number) ?? 0;
        const model = (item.productName as string) ?? (item.model as string) ?? "Phone";
        setPendingAIItem({
          model,
          imei: item.imei as string | null,
          variantId: item.variantId as number,
          inventoryId: (item.inventoryId ?? item.id) as number,
          cost,
          defaultPrice: price,
          brandName: item.brandName as string | undefined,
        });
      } else if (type === "accessory") {
        const acc = item as { id: number; name: string; salePrice: number; purchasePrice: number; stockQuantity: number };
        if (acc.stockQuantity < 1) {
          showToast(acc.name + " out of stock", "error");
          return;
        }
        const existing = cart.find((c) => c.isAccessory && c.accessoryProductId === acc.id);
        if (existing) {
          setCart((prev) =>
            prev.map((c) => {
              if (c.id !== existing.id) return c;
              const qty = (c.quantity ?? 1) + 1;
              return { ...c, quantity: qty, price: acc.salePrice * qty, cost: acc.purchasePrice * qty, profit: acc.salePrice * qty - acc.purchasePrice * qty };
            })
          );
        } else {
          setCart((prev) => [
            ...prev,
            {
              id: crypto.randomUUID(),
              model: acc.name,
              imei: null,
              price: acc.salePrice,
              cost: acc.purchasePrice,
              profit: acc.salePrice - acc.purchasePrice,
              isAccessory: true,
              accessoryProductId: acc.id,
              quantity: 1,
            },
          ]);
        }
        showToast(acc.name + " added", "success");
      }
    },
    [cart, showToast]
  );

  const handleAIAccept = useCallback(
    (price: number) => {
      if (!pendingAIItem) return;
      addPhoneToCart({ ...pendingAIItem, price, brand: pendingAIItem.brandName });
      scanInputRef.current?.focus();
    },
    [pendingAIItem, addPhoneToCart]
  );

  const handleAICancel = useCallback(() => {
    setPendingAIItem(null);
    scanInputRef.current?.focus();
  }, []);

  const addByCode = useCallback(async () => {
    const code = imeiInput.trim();
    if (!code || imeiLoading) return;
    if (cart.some((c) => !c.isAccessory && c.imei === code)) {
      showToast("Duplicate IMEI already in cart", "error");
      return;
    }
    setImeiLoading(true);
    try {
      const res = await fetch(`/api/pos/lookup?code=${encodeURIComponent(code)}${customerType === "dealer" ? "&customerType=DEALER" : ""}`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok || !data.found) {
        showToast(data.error ?? "Product not found", "error");
        return;
      }
      const { item } = data;
      const price = item.price ?? item.variant?.defaultSalePrice ?? 0;
      const cost = item.costPrice ?? item.purchasePrice ?? 0;
      const model = item.productName ?? `${item.variant?.product?.name ?? "Phone"} — ${item.variant?.sku ?? ""}`;
      setPendingAIItem({
        model,
        imei: item.imei,
        variantId: item.variantId,
        inventoryId: item.id,
        cost,
        defaultPrice: price,
        brandName: item.brandName,
      });
      setImeiInput("");
    } catch {
      showToast("Failed to lookup", "error");
    } finally {
      setImeiLoading(false);
    }
  }, [imeiInput, imeiLoading, cart, customerType, showToast]);

  const addFromGridSmartphone = useCallback(
    (s: GridData["smartphones"][0]) => {
      if (cart.some((c) => !c.isAccessory && c.inventoryId === s.inventoryId)) {
        showToast("Already in cart", "error");
        return;
      }
      setPendingAIItem({
        model: s.productName,
        imei: s.imei,
        variantId: s.variantId,
        inventoryId: s.inventoryId,
        cost: s.costPrice ?? 0,
        defaultPrice: s.price,
        brandName: s.brandName,
      });
    },
    [cart, showToast]
  );

  const addAccessory = useCallback(
    (acc: { id: number; name: string; salePrice: number; purchasePrice: number; stockQuantity: number }) => {
      if (acc.stockQuantity < 1) {
        showToast(acc.name + " out of stock", "error");
        return;
      }
      const existing = cart.find((c) => c.isAccessory && c.accessoryProductId === acc.id);
      if (existing) {
        setCart((prev) =>
          prev.map((c) => {
            if (c.id !== existing.id) return c;
            const qty = (c.quantity ?? 1) + 1;
            return { ...c, quantity: qty, price: acc.salePrice * qty, cost: acc.purchasePrice * qty, profit: acc.salePrice * qty - acc.purchasePrice * qty };
          })
        );
      } else {
        setCart((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            model: acc.name,
            imei: null,
            price: acc.salePrice,
            cost: acc.purchasePrice,
            profit: acc.salePrice - acc.purchasePrice,
            isAccessory: true,
            accessoryProductId: acc.id,
            quantity: 1,
          },
        ]);
      }
      showToast(acc.name + " added", "success");
    },
    [cart, showToast]
  );

  const addBundle = useCallback(
    (bundle: GridData["bundles"][0]) => {
      const canAdd = bundle.items.every((i) => i.stockQuantity >= i.quantity);
      if (!canAdd) {
        showToast(bundle.name + " – some items out of stock", "error");
        return;
      }
      const totalCost = bundle.items.reduce((s, i) => {
        const acc = posAccessories?.products.find((p) => p.id === i.accessoryProductId);
        return s + (acc?.purchasePrice ?? 0) * i.quantity;
      }, 0);
      setCart((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          model: bundle.name,
          imei: null,
          price: bundle.bundlePrice,
          cost: totalCost,
          profit: bundle.bundlePrice - totalCost,
          isBundle: true,
          bundleId: bundle.id,
          bundleItems: bundle.items.map((i) => ({ accessoryProductId: i.accessoryProductId, quantity: i.quantity })),
        },
      ]);
      showToast(bundle.name + " added", "success");
    },
    [posAccessories, showToast]
  );

  const addUsedPhone = useCallback(
    (u: GridData["usedPhones"][0]) => {
      setCart((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          model: u.label,
          imei: u.imei1 ?? undefined,
          price: u.expectedSalePrice,
          cost: u.purchasePrice,
          profit: u.expectedSalePrice - u.purchasePrice,
          variantId: undefined,
          inventoryId: u.id,
        },
      ]);
      showToast(u.label + " added", "success");
    },
    [showToast]
  );

  const removeFromCart = useCallback((id: string) => setCart((prev) => prev.filter((c) => c.id !== id)), []);
  const updateCartPrice = useCallback((id: string, price: number) => {
    setCart((prev) =>
      prev.map((c) => (c.id !== id ? c : { ...c, price, profit: price - c.cost }))
    );
  }, []);

  const updateCartQty = useCallback((id: string, delta: number) => {
    setCart((prev) =>
      prev.map((c) => {
        if (c.id !== id || !c.isAccessory || !c.accessoryProductId) return c;
        const qty = Math.max(1, (c.quantity ?? 1) + delta);
        const unitPrice = c.price / (c.quantity ?? 1);
        const unitCost = c.cost / (c.quantity ?? 1);
        return { ...c, quantity: qty, price: unitPrice * qty, cost: unitCost * qty, profit: unitPrice * qty - unitCost * qty };
      })
    );
  }, []);

  useEffect(() => {
    if (permissions && !permissions.discount && discount !== 0) {
      setDiscount(0);
    }
  }, [permissions, discount]);

  const handleCheckout = useCallback(async () => {
    if (cart.length === 0) return;
    setCompleting(true);
    try {
      const total = cart.reduce((s, c) => s + c.price, 0);
      const exchangeVal = exchange?.value ?? 0;
      const discountApplied = allowDiscount ? discount : 0;
      const finalTotal = Math.max(0, total - discountApplied - exchangeVal);
      const isCredit = paymentMethod === "Credit";

      const lines = cart
        .filter((c) => !c.isAccessory && !c.isBundle && c.variantId)
        .map((c) => ({
          variantId: c.variantId!,
          imei: c.imei || undefined,
          inventoryId: c.inventoryId || undefined,
          salePrice: c.price,
        }));

      const accessoryLines: { accessoryProductId: number; quantity: number; salePrice: number }[] = [];
      const usedPhoneLines: { usedPhoneId: number; salePrice: number }[] = [];
      for (const c of cart) {
        if (c.isBundle && c.bundleItems?.length) {
          const totalQty = c.bundleItems.reduce((s, i) => s + i.quantity, 0);
          const pricePerQty = totalQty > 0 ? c.price / totalQty : 0;
          for (const bi of c.bundleItems) {
            accessoryLines.push({ accessoryProductId: bi.accessoryProductId, quantity: bi.quantity, salePrice: pricePerQty });
          }
        } else if (c.isAccessory && c.accessoryProductId) {
          accessoryLines.push({
            accessoryProductId: c.accessoryProductId,
            quantity: c.quantity ?? 1,
            salePrice: c.price / (c.quantity ?? 1),
          });
        } else if (!c.isAccessory && !c.isBundle && !c.variantId && c.inventoryId) {
          usedPhoneLines.push({ usedPhoneId: c.inventoryId, salePrice: c.price });
        }
      }

      if (lines.length === 0 && accessoryLines.length === 0 && usedPhoneLines.length === 0) {
        showToast("Cart is empty.", "error");
        setCompleting(false);
        return;
      }
      if (customerType === "dealer" && !dealerId) {
        showToast("Please select a dealer.", "error");
        setCompleting(false);
        return;
      }
      if (customerType === "customer" && !customerId) {
        showToast("Please select a customer.", "error");
        setCompleting(false);
        return;
      }
      if (isCredit && customerType === "walk-in") {
        showToast("Select a customer or dealer for Credit (Khata).", "error");
        setCompleting(false);
        return;
      }
      if (activeCampaign) {
        const phone = customerType === "walk-in" ? walkInPhone.trim().replace(/\D/g, "") : customerPhoneOverride.trim().replace(/\D/g, "");
        if (phone.length < 4) {
          showToast("Customer phone required for Lucky Draw participation", "error");
          setCompleting(false);
          return;
        }
      }

      const resolvedCustomerId = customerType === "dealer" ? dealerId : customerId;
      const paidAmount = isCredit ? 0 : finalTotal;
      const luckyDrawContribution = activeCampaign ? activeCampaign.fundPerSale : 0;
      const luckyDrawPhone =
        activeCampaign && customerType === "walk-in"
          ? walkInPhone.trim()
          : activeCampaign && (customerType === "customer" || customerType === "dealer")
            ? customerPhoneOverride.trim()
            : undefined;

      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          customerId: resolvedCustomerId ? Number(resolvedCustomerId) : undefined,
          customerName: !resolvedCustomerId ? (walkInName.trim() || "Walk-in") : undefined,
          customerPhone: !resolvedCustomerId ? walkInPhone.trim() || undefined : undefined,
          customerPhoneOverride: luckyDrawPhone,
          customerType: !resolvedCustomerId ? "WALK_IN" : customerType === "dealer" ? "DEALER" : "REGULAR",
          invoiceNo: `POS-${Date.now().toString(36).toUpperCase().slice(-6)}`,
          date: new Date().toISOString().split("T")[0],
          paidAmount,
          paymentMethod: paymentMethod === "Bank Transfer" ? "Bank" : paymentMethod,
          lines,
          accessoryLines,
          usedPhoneLines,
          discount: discountApplied,
          luckyDrawContribution,
          exchange: exchange
            ? { model: exchange.model, imei: exchange.imei || undefined, value: exchange.value, condition: "Average" }
            : undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed to create invoice");
      }
      const sale = await res.json();
      showToast("Sale complete!", "success");
      setCart([]);
      setDiscount(0);
      setExchange(null);
      router.push(`/sales/${sale.id}`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Failed to checkout", "error");
    } finally {
      setCompleting(false);
    }
  }, [
    cart,
    customerType,
    customerId,
    dealerId,
    discount,
    exchange,
    paymentMethod,
    showToast,
    activeCampaign,
    walkInPhone,
    walkInName,
    customerPhoneOverride,
    allowDiscount,
  ]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "F1") {
        e.preventDefault();
        scanInputRef.current?.focus();
      }
      if (e.key === "F2") {
        e.preventDefault();
        scanInputRef.current?.focus();
      }
      if (e.key === "F3") {
        e.preventDefault();
        customerPanelRef.current?.querySelector<HTMLElement>("button, input, select")?.focus();
      }
      if (e.key === "F4") {
        e.preventDefault();
        paymentPanelRef.current?.scrollIntoView({ behavior: "smooth" });
      }
      if (e.key === "F5") {
        e.preventDefault();
        if (cart.length > 0) handleCheckout();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cart.length, handleCheckout]);

  const subtotal = cart.reduce((s, c) => s + c.price, 0);
  const totalProfit = cart.reduce((s, c) => s + c.profit, 0);
  const effectiveDiscount = allowDiscount ? discount : 0;
  const finalTotal = Math.max(0, subtotal - effectiveDiscount - (exchange?.value ?? 0));
  const suggestedAccessories = posAccessories?.suggested ?? [];

  if (!permsLoading && permissions && permissions.pos === false) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-500">
        POS is disabled for your account…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="bg-white border-b border-slate-200 px-4 py-3 flex flex-wrap items-center gap-3 shrink-0">
        <Link href="/sales" className="text-slate-500 hover:text-slate-700 flex items-center gap-1.5 text-sm">
          <Receipt className="w-4 h-4" />
          Recent Sales
        </Link>
        <div className="flex-1 min-w-[200px] max-w-xl flex gap-2">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Scanner
              imeiInput={imeiInput}
              onImeiChange={setImeiInput}
              onScan={addByCode}
              onSelectResult={handleSelectSearchResult}
              loading={imeiLoading}
              customerType={customerType === "dealer" ? "dealer" : "walk-in"}
              inputRef={scanInputRef}
            />
          </div>
          <button
            type="button"
            onClick={() => scanInputRef.current?.focus()}
            className="px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 flex items-center gap-2 shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            Quick Add
          </button>
          <button
            type="button"
            onClick={() => scanInputRef.current?.focus()}
            className="px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 flex items-center gap-2 shrink-0"
          >
            <QrCode className="w-4 h-4" />
            Scan IMEI
          </button>
        </div>
        {toast && (
          <div
            className={`fixed top-4 right-4 z-50 rounded-lg px-4 py-2 text-sm font-medium shadow-lg ${
              toast.type === "success" ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"
            }`}
          >
            {toast.message}
          </div>
        )}
      </header>

      {pendingAIItem && (
        <div className="fixed inset-0 z-40 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
            <AIPricePanel
              pending={pendingAIItem}
              onAccept={handleAIAccept}
              onCancel={handleAICancel}
              formatCurrency={formatCurrency}
            />
          </div>
        </div>
      )}

      <div className="flex-1 flex min-h-0 p-4 gap-4 overflow-hidden">
        {/* Left — Product Grid */}
        <div className="w-[340px] shrink-0 flex flex-col bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="flex border-b border-slate-200 bg-slate-50 p-1 gap-1">
            {(["smartphones", "accessories", "used", "bundles"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setGridSection(s)}
                className={`flex-1 py-2 px-2 text-xs font-medium rounded-lg capitalize ${
                  gridSection === s ? "bg-white text-slate-900 shadow" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {s === "smartphones" && <Smartphone className="w-4 h-4 inline-block mr-1 align-middle" />}
                {s === "accessories" && <Package className="w-4 h-4 inline-block mr-1 align-middle" />}
                {s === "used" && "Used"}
                {s === "bundles" && <Boxes className="w-4 h-4 inline-block mr-1 align-middle" />}
                {s === "smartphones" && "Phones"}
                {s === "accessories" && "Accessories"}
                {s === "bundles" && "Bundles"}
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-y-auto p-3">
            {gridSection === "smartphones" && gridData?.smartphones && (
              <div className="grid grid-cols-2 gap-2">
                {gridData.smartphones.slice(0, 24).map((s) => (
                  <button
                    key={s.inventoryId}
                    type="button"
                    onClick={() => addFromGridSmartphone(s)}
                    className="rounded-lg border border-slate-200 p-3 text-left hover:border-slate-300 hover:bg-slate-50 transition-colors flex items-start gap-2"
                  >
                    <span className="shrink-0 w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center">
                      <Smartphone className="w-5 h-5 text-slate-500" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-slate-900 truncate">{s.productName}</p>
                      <p className="text-sm font-semibold text-emerald-600 mt-0.5">{formatCurrency(s.price)}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
            {gridSection === "accessories" && gridData?.accessories && (
              <div className="grid grid-cols-2 gap-2">
                {gridData.accessories.slice(0, 32).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => addAccessory(a)}
                    disabled={a.stockQuantity < 1}
                    className="rounded-lg border border-slate-200 p-3 text-left hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50 transition-colors flex items-start gap-2"
                  >
                    <span className="shrink-0 w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center">
                      <Package className="w-5 h-5 text-slate-500" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-slate-900 truncate">{a.name}</p>
                      <p className="text-sm font-semibold text-emerald-600 mt-0.5">{formatCurrency(a.salePrice)}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
            {gridSection === "used" && gridData?.usedPhones && (
              <div className="grid grid-cols-2 gap-2">
                {gridData.usedPhones.slice(0, 20).map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => addUsedPhone(u)}
                    className="rounded-lg border border-slate-200 p-3 text-left hover:border-slate-300 hover:bg-slate-50 transition-colors flex items-start gap-2"
                  >
                    <span className="shrink-0 w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center">
                      <RefreshCw className="w-5 h-5 text-amber-700" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-slate-900 truncate">{u.label}</p>
                      <p className="text-sm font-semibold text-emerald-600 mt-0.5">{formatCurrency(u.expectedSalePrice)}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
            {gridSection === "bundles" && gridData?.bundles && (
              <div className="space-y-2">
                {gridData.bundles.slice(0, 12).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => addBundle(b)}
                    className="w-full rounded-lg border border-slate-200 p-3 text-left hover:border-slate-300 hover:bg-slate-50 transition-colors flex items-center gap-3"
                  >
                    <span className="shrink-0 w-10 h-10 rounded-lg bg-violet-100 flex items-center justify-center">
                      <Boxes className="w-5 h-5 text-violet-700" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 truncate">{b.name}</p>
                      <p className="text-sm font-semibold text-emerald-600">{formatCurrency(b.bundlePrice)}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="p-3 border-t border-slate-200 bg-slate-50">
            <p className="text-xs font-medium text-slate-500 mb-2">Quick accessories</p>
            <div className="flex flex-wrap gap-2">
              {ACCESSORY_QUICK.map((name) => {
                const acc = gridData?.accessories?.find((a) => a.name.toLowerCase().includes(name.toLowerCase()));
                if (!acc) return null;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => addAccessory(acc)}
                    disabled={acc.stockQuantity < 1}
                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                  >
                    {name}
                  </button>
                );
              })}
            </div>
            {cart.some((c) => !c.isAccessory) && suggestedAccessories.length > 0 && (
              <>
                <p className="text-xs font-medium text-slate-500 mt-3 mb-2">Suggested</p>
                <div className="flex flex-wrap gap-2">
                  {suggestedAccessories.slice(0, 5).map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => addAccessory({ ...a, purchasePrice: 0 })}
                      disabled={a.stockQuantity < 1}
                      className="px-3 py-1.5 rounded-lg bg-violet-100 text-violet-800 border border-violet-200 text-xs font-medium hover:bg-violet-200 disabled:opacity-50"
                    >
                      {a.name}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Center — Cart */}
        <div className="flex-1 min-w-0 flex flex-col bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h2 className="font-semibold text-slate-800 flex items-center gap-2">
              <ShoppingBag className="w-5 h-5" />
              Cart ({cart.length})
            </h2>
          </div>
          <div className="flex-1 overflow-auto min-h-0">
            {cart.length === 0 ? (
              <div className="p-8 text-center text-slate-500">
                Scan IMEI or tap a product to add.
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-white border-b border-slate-200">
                  <tr>
                    <th className="text-left px-4 py-2 font-medium text-slate-600">Product</th>
                    <th className="text-left px-4 py-2 font-medium text-slate-600 w-24">Qty</th>
                    <th className="text-right px-4 py-2 font-medium text-slate-600">Price</th>
                    <th className="text-right px-4 py-2 font-medium text-slate-600">Profit</th>
                    <th className="w-12" />
                  </tr>
                </thead>
                <tbody>
                  {cart.map((item) => (
                    <tr key={item.id} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="px-4 py-2">
                        <span className="font-medium text-slate-800">
                          {item.model}
                          {item.quantity && item.quantity > 1 && (
                            <span className="text-slate-500 font-normal"> × {item.quantity}</span>
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-2">
                        {item.isAccessory && item.accessoryProductId ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.id, -1)}
                              className="p-1 rounded hover:bg-slate-200"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-8 text-center">{item.quantity ?? 1}</span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.id, 1)}
                              className="p-1 rounded hover:bg-slate-200"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          "1"
                        )}
                      </td>
                      <td className="px-4 py-2 text-right">
                        {!item.isAccessory && !item.isBundle ? (
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={item.price}
                            onChange={(e) => updateCartPrice(item.id, parseFloat(e.target.value) || 0)}
                            className="w-20 px-2 py-1 text-right text-sm border border-slate-200 rounded"
                          />
                        ) : (
                          formatCurrency(item.price)
                        )}
                      </td>
                      <td className="px-4 py-2 text-right">
                        <span className={item.profit >= 0 ? "text-emerald-600" : "text-rose-600"}>
                          {formatCurrency(item.profit)}
                        </span>
                      </td>
                      <td className="px-4 py-2">
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.id)}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex justify-between text-sm">
            <span className="text-slate-600">Items: {cart.length}</span>
            <span className="font-medium">Subtotal: {formatCurrency(subtotal)}</span>
            <span className="font-semibold text-emerald-600">Profit: {formatCurrency(totalProfit)}</span>
          </div>
        </div>

        {/* Right — Checkout */}
        <div className="w-[320px] shrink-0 flex flex-col gap-4 overflow-y-auto">
          <div ref={customerPanelRef} className="bg-white rounded-xl border border-slate-200 p-4">
            <h3 className="font-semibold text-slate-800 mb-3 flex items-center gap-2">
              <User className="w-4 h-4" />
              Customer
            </h3>
            <Customer
              customerType={customerType}
              onTypeChange={setCustomerType}
              customerId={customerId}
              onCustomerChange={setCustomerId}
              dealerId={dealerId}
              onDealerChange={setDealerId}
              formatCurrency={formatCurrency}
              luckyDrawActive={!!activeCampaign}
              walkInPhone={walkInPhone}
              onWalkInPhoneChange={setWalkInPhone}
              walkInName={walkInName}
              onWalkInNameChange={setWalkInName}
              customerPhoneOverride={customerPhoneOverride}
              onCustomerPhoneOverrideChange={setCustomerPhoneOverride}
            />
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <Exchange exchange={exchange} onSet={setExchange} onUpdate={setExchange} formatCurrency={formatCurrency} />
          </div>

          <div ref={paymentPanelRef} className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <h3 className="font-semibold text-slate-800">Payment</h3>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Subtotal</span>
                <span className="font-medium">{formatCurrency(subtotal)}</span>
              </div>
              {allowDiscount && (
              <div>
                <label className="block text-xs text-slate-600 mb-0.5">Discount</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={discount || ""}
                  onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200"
                />
              </div>
              )}
              {exchange && exchange.value > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Exchange</span>
                  <span>-{formatCurrency(exchange.value)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-slate-200">
                <span className="font-medium text-slate-800">Final Total</span>
                <span className="font-bold text-lg text-slate-900">{formatCurrency(finalTotal)}</span>
              </div>
              {allowPriceView && (
              <div className="flex justify-between">
                <span className="text-slate-600">Profit</span>
                <span className={`font-semibold ${totalProfit >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                  {formatCurrency(totalProfit)}
                </span>
              </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-2">Payment method</label>
              <div className="flex flex-wrap gap-2">
                {[
                  { key: "Cash", icon: Banknote },
                  { key: "Bank Transfer", icon: Truck },
                  { key: "Credit", icon: CreditCard },
                ].map(({ key, icon: Icon }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPaymentMethod(key === "Bank Transfer" ? "Bank" : key)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-sm font-medium ${
                      paymentMethod === (key === "Bank Transfer" ? "Bank" : key)
                        ? "bg-slate-900 text-white border-slate-900"
                        : "border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {key}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={handleCheckout}
              disabled={cart.length === 0 || completing}
              className="w-full mt-4 py-4 rounded-xl bg-emerald-600 text-white text-lg font-semibold hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {completing ? "Processing…" : "Complete Sale"}
            </button>
            <p className="text-xs text-slate-500 text-center mt-2">
              F1 Scan · F2 Search · F3 Customer · F4 Payment · F5 Complete
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
