"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { Scanner } from "@/components/POS/Scanner";
import { Cart, type CartItem } from "@/components/POS/Cart";
import { Customer } from "@/components/POS/Customer";
import { Exchange, type ExchangeData } from "@/components/POS/Exchange";
import { Summary } from "@/components/POS/Summary";
import { AIPricePanel } from "@/components/POS/AIPricePanel";
import { AccessoriesPanel } from "@/components/POS/AccessoriesPanel";

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

type AccessoryProduct = {
  id: number;
  name: string;
  salePrice: number;
  purchasePrice: number;
  stockQuantity: number;
  category?: { name: string };
};

const ACCESSORY_QUICK_NAMES = ["Charger", "Cable", "Glass", "Cover", "Protector", "Handsfree", "Case", "Screen Guard"];

export default function POSPage() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerType, setCustomerType] = useState<"walk-in" | "customer" | "dealer">("walk-in");
  const [customerId, setCustomerId] = useState("");
  const [dealerId, setDealerId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [imeiInput, setImeiInput] = useState("");
  const [imeiLoading, setImeiLoading] = useState(false);
  const [accessories, setAccessories] = useState<AccessoryProduct[]>([]);
  const [exchange, setExchange] = useState<ExchangeData | null>(null);
  const [discount, setDiscount] = useState(0);
  const [printAfterCheckout, setPrintAfterCheckout] = useState(false);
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
  const [posAccessories, setPosAccessories] = useState<{
    products: { id: number; name: string; salePrice: number; purchasePrice?: number; stockQuantity: number }[];
    bundles: { id: number; name: string; bundlePrice: number; items: { accessoryProductId: number; quantity: number; name: string; stockQuantity: number }[] }[];
    suggested: { id: number; name: string; salePrice: number; stockQuantity: number }[];
  } | null>(null);
  const scanInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/lucky-draw/active", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => (d.enabled && d.campaign ? d.campaign : null))
      .then(setActiveCampaign)
      .catch(() => setActiveCampaign(null));
  }, []);

  const showToast = useCallback((message: string, type: "success" | "error") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    fetch("/api/accessories/products", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setAccessories(Array.isArray(d) ? d : []))
      .catch(() => setAccessories([]));
  }, []);

  const cartBrand = cart.find((c) => !c.isAccessory && c.brand)?.brand ?? "";
  useEffect(() => {
    const url = cartBrand ? `/api/pos/accessories?brand=${encodeURIComponent(cartBrand)}` : "/api/pos/accessories";
    fetch(url, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setPosAccessories)
      .catch(() => setPosAccessories(null));
  }, [cartBrand]);

  const addPhoneToCart = useCallback(
    (item: {
      model: string;
      imei: string | null;
      variantId: number;
      inventoryId: number;
      cost: number;
      price: number;
      brand?: string;
    }) => {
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
              return {
                ...c,
                quantity: qty,
                price: acc.salePrice * qty,
                cost: acc.purchasePrice * qty,
                profit: acc.salePrice * qty - acc.purchasePrice * qty,
              };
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
      addPhoneToCart({
        ...pendingAIItem,
        price,
        brand: pendingAIItem.brandName,
      });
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
      const customerTypeParam =
        customerType === "dealer" ? "&customerType=DEALER" : "";
      const res = await fetch(
        `/api/pos/lookup?code=${encodeURIComponent(code)}${customerTypeParam}`,
        { credentials: "include" }
      );
      const data = await res.json();
      if (!res.ok || !data.found) {
        showToast(data.error ?? "Product not found", "error");
        return;
      }
      const { item } = data;
      const price = item.price ?? item.variant?.defaultSalePrice ?? 0;
      const cost = item.costPrice ?? item.purchasePrice ?? 0;
      const model =
        item.productName ?? `${item.variant?.product?.name ?? "Phone"} — ${item.variant?.sku ?? ""}`;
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

  const addBundle = useCallback(
    (bundle: { id: number; name: string; bundlePrice: number; items: { accessoryProductId: number; quantity: number; name: string; stockQuantity: number }[] }) => {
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
      scanInputRef.current?.focus();
    },
    [posAccessories, showToast]
  );

  const addAccessory = useCallback(
    (acc: AccessoryProduct) => {
      if (acc.stockQuantity < 1) {
        showToast(acc.name + " out of stock", "error");
        return;
      }
      const existing = cart.find(
        (c) => c.isAccessory && c.accessoryProductId === acc.id
      );
      if (existing) {
        setCart((prev) =>
          prev.map((c) => {
            if (c.id !== existing.id) return c;
            const qty = (c.quantity ?? 1) + 1;
            const price = acc.salePrice * qty;
            const cost = acc.purchasePrice * qty;
            return {
              ...c,
              quantity: qty,
              price,
              cost,
              profit: price - cost,
            };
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
      scanInputRef.current?.focus();
    },
    [cart, showToast]
  );

  const removeFromCart = useCallback((id: string) => {
    setCart((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const updateCartPrice = useCallback((id: string, price: number) => {
    setCart((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const profit = price - c.cost;
        return { ...c, price, profit };
      })
    );
  }, []);

  const handleCheckout = useCallback(async () => {
    if (cart.length === 0) return;
    setCompleting(true);
    try {
      const total = cart.reduce((s, c) => s + c.price, 0);
      const exchangeVal = exchange?.value ?? 0;
      const finalTotal = Math.max(0, total - discount - exchangeVal);
      const isCredit = paymentMethod === "Credit";

      const lines = cart
        .filter((c) => !c.isAccessory && c.variantId)
        .map((c) => ({
          variantId: c.variantId!,
          imei: c.imei || undefined,
          inventoryId: c.inventoryId || undefined,
          salePrice: c.price,
        }));

      const accessoryLines: { accessoryProductId: number; quantity: number; salePrice: number }[] = [];
      for (const c of cart) {
        if (c.isBundle && c.bundleItems && c.bundleItems.length > 0) {
          const totalQty = c.bundleItems.reduce((s, i) => s + i.quantity, 0);
          const pricePerQty = totalQty > 0 ? c.price / totalQty : 0;
          for (const bi of c.bundleItems) {
            accessoryLines.push({
              accessoryProductId: bi.accessoryProductId,
              quantity: bi.quantity,
              salePrice: pricePerQty,
            });
          }
        } else if (c.isAccessory && c.accessoryProductId) {
          accessoryLines.push({
            accessoryProductId: c.accessoryProductId,
            quantity: c.quantity ?? 1,
            salePrice: c.price / (c.quantity ?? 1),
          });
        }
      }

      if (lines.length === 0 && accessoryLines.length === 0) {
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
        const phone =
          customerType === "walk-in"
            ? walkInPhone.trim().replace(/\D/g, "")
            : customerPhoneOverride.trim().replace(/\D/g, "");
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
          discount,
          luckyDrawContribution,
          exchange: exchange
            ? {
                model: exchange.model,
                imei: exchange.imei || undefined,
                value: exchange.value,
                condition: "Average",
              }
            : undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Failed to create invoice");
      }

      const sale = await res.json();
      showToast("Invoice created successfully", "success");
      setCart([]);
      setDiscount(0);
      setExchange(null);
      const printParam = printAfterCheckout ? "?print=1" : "";
      window.location.href = `/sales/${sale.id}${printParam}`;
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
    printAfterCheckout,
    showToast,
      activeCampaign,
    walkInPhone,
    walkInName,
    customerPhoneOverride,
  ]);

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/sales" className="text-sm text-slate-500 hover:text-slate-700">
            ← Sales
          </Link>
          <h1 className="text-xl font-bold text-slate-900">POS Fast Billing</h1>
        </div>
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

      {/* Top: Search IMEI, phone model, accessory */}
      <Scanner
        imeiInput={imeiInput}
        onImeiChange={setImeiInput}
        onScan={addByCode}
        onSelectResult={handleSelectSearchResult}
        loading={imeiLoading}
        customerType={customerType === "dealer" ? "dealer" : "walk-in"}
        inputRef={scanInputRef}
      />

      {/* AI Price Panel - shown when phone selected */}
      {pendingAIItem && (
        <AIPricePanel
          pending={pendingAIItem}
          onAccept={handleAIAccept}
          onCancel={handleAICancel}
          formatCurrency={formatCurrency}
        />
      )}

      {/* Middle + Right + Accessories Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <Cart
            items={cart}
            onRemove={removeFromCart}
            onUpdatePrice={updateCartPrice}
            formatCurrency={formatCurrency}
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
            <Exchange
              exchange={exchange}
              onSet={setExchange}
              onUpdate={setExchange}
              formatCurrency={formatCurrency}
            />
          </div>
        </div>
        <div className="space-y-4">
          {posAccessories && (
            <AccessoriesPanel
              products={posAccessories.products}
              bundles={posAccessories.bundles}
              suggested={posAccessories.suggested}
              onAddAccessory={(acc) =>
                addAccessory({
                  id: acc.id,
                  name: acc.name,
                  salePrice: acc.salePrice,
                  purchasePrice: acc.purchasePrice ?? 0,
                  stockQuantity: acc.stockQuantity,
                  category: { name: "" },
                })
              }
              onAddBundle={addBundle}
              formatCurrency={formatCurrency}
            />
          )}
          <Summary
            items={cart}
            discount={discount}
            onDiscountChange={setDiscount}
            exchangeValue={exchange?.value ?? 0}
            paymentMethod={paymentMethod}
            onPaymentMethodChange={setPaymentMethod}
            onComplete={handleCheckout}
            formatCurrency={formatCurrency}
            completing={completing}
            printAfterCheckout={printAfterCheckout}
            onPrintAfterCheckoutChange={setPrintAfterCheckout}
            luckyDrawContribution={activeCampaign?.fundPerSale ?? 0}
          />
        </div>
      </div>
    </div>
  );
}
