"use client";

import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { Minus, Plus, Trash2, Search, Barcode, X } from "lucide-react";
import type { CartItem } from "@/components/POS/Cart";
import { playScanBeep } from "@/lib/scan-beep";
import { useStaffFeaturePermissions } from "@/components/staff/StaffFeaturePermissionsProvider";
import { SecureStaffPrice } from "@/components/staff/SecureStaffPrice";
import {
  clearMobilePosCart,
  getCachedImei,
  getCachedPosGrid,
  getMobilePosCart,
  getPendingSales,
  isOnline,
  preloadImeiCache,
  saveCachedPosGrid,
  saveMobilePosCart,
  savePendingSale,
  syncPendingSales,
} from "@/lib/pos-offline";
import {
  getOrCreateStaffTrackingDeviceId,
  getStaffTrackingDeviceLabel,
} from "@/lib/staff-client-device-id";

const MobileBarcodeScanner = dynamic(
  () => import("@/components/POS/MobileBarcodeScanner").then((m) => m.MobileBarcodeScanner),
  { ssr: false }
);

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

type GridPhone = {
  inventoryId: number;
  variantId: number;
  productName: string;
  brandName: string;
  price: number;
  costPrice?: number;
  imei: string | null;
};

type GridAccessory = {
  id: number;
  name: string;
  salePrice: number;
  purchasePrice: number;
  stockQuantity: number;
};

type GridData = {
  smartphones: GridPhone[];
  accessories: GridAccessory[];
};

type PendingPhone = {
  model: string;
  imei: string | null;
  variantId: number;
  inventoryId: number;
  cost: number;
  defaultPrice: number;
};

const QUICK_ADD_LABELS = ["Charger", "Cable", "Glass", "Earbuds"] as const;

type StaffMobilePosProps = {
  initialFabAction?: "scan" | "manual";
};

function StaffMobilePOSInner({ initialFabAction }: StaffMobilePosProps) {
  const router = useRouter();
  const { permissions, loading: permsLoading } = useStaffFeaturePermissions();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState("");
  const [gridData, setGridData] = useState<GridData | null>(null);
  const [gridLoading, setGridLoading] = useState(true);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [pending, setPending] = useState<PendingPhone | null>(null);
  const [priceDraft, setPriceDraft] = useState("");
  const [completing, setCompleting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [walkInName, setWalkInName] = useState("");
  const [walkInPhone, setWalkInPhone] = useState("");
  const [discount, setDiscount] = useState(0);
  const [activeCampaign, setActiveCampaign] = useState<{ fundPerSale: number } | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [online, setOnline] = useState(true);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [connectionState, setConnectionState] = useState<"ONLINE" | "DISCONNECTED">("DISCONNECTED");
  const [adminControl, setAdminControl] = useState({
    posEnabled: true,
    scannerEnabled: true,
    salesEnabled: true,
  });
  const canDiscount = permissions?.discount !== false;
  const canViewPrice = permissions?.priceView === true;
  const canAddCustomer = permissions?.customerCreate !== false;
  const canUseScanner = permissions?.pos !== false && adminControl.posEnabled && adminControl.scannerEnabled;

  const searchRef = useRef<HTMLInputElement>(null);
  const cartRef = useRef<CartItem[]>([]);
  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);

  useEffect(() => {
    if (!initialFabAction) return;
    if (initialFabAction === "scan") {
      setScannerOpen(true);
      return;
    }
    if (initialFabAction === "manual") {
      const id = window.requestAnimationFrame(() => searchRef.current?.focus());
      return () => window.cancelAnimationFrame(id);
    }
  }, [initialFabAction]);

  useEffect(() => {
    fetch("/api/lucky-draw/active", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => (d?.enabled && d?.campaign ? d.campaign : null))
      .then(setActiveCampaign)
      .catch(() => setActiveCampaign(null));
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const hasInternet = isOnline();
        setOnline(hasInternet);
        if (hasInternet) {
          const res = await fetch("/api/pos/grid?customerType=WALK_IN", { credentials: "include" });
          const d = (res.ok ? await res.json() : null) as GridData | null;
          if (!cancelled && d && Array.isArray(d.smartphones) && Array.isArray(d.accessories)) {
            setGridData({ smartphones: d.smartphones, accessories: d.accessories });
            await saveCachedPosGrid({
              smartphones: d.smartphones,
              accessories: d.accessories,
            });
          }
          void preloadImeiCache().catch(() => {});
        } else {
          const cached = await getCachedPosGrid();
          if (!cancelled && cached) {
            setGridData({ smartphones: cached.smartphones, accessories: cached.accessories });
          }
        }
      } catch {
        const cached = await getCachedPosGrid();
        if (!cancelled && cached) {
          setGridData({ smartphones: cached.smartphones, accessories: cached.accessories });
        }
      } finally {
        if (!cancelled) setGridLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setInterval> | null = null;
    const pullControl = async () => {
      try {
        const res = await fetch("/api/shop/push-control", { credentials: "include" });
        if (!res.ok) return;
        const data = await res.json();
        if (!active || !data?.controls) return;
        setAdminControl({
          posEnabled: data.controls.posEnabled !== false,
          scannerEnabled: data.controls.scannerEnabled !== false,
          salesEnabled: data.controls.salesEnabled !== false,
        });
      } catch {
        // no-op
      }
    };
    void pullControl();
    timer = setInterval(() => {
      void pullControl();
    }, 7000);
    return () => {
      active = false;
      if (timer) clearInterval(timer);
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  }, []);

  const refreshPendingCount = useCallback(async () => {
    try {
      const q = await getPendingSales();
      setPendingSyncCount(q.length);
    } catch {
      setPendingSyncCount(0);
    }
  }, []);

  const runPendingSync = useCallback(async () => {
    if (!isOnline()) return;
    setSyncing(true);
    try {
      const res = await syncPendingSales();
      if (res.synced > 0) {
        showToast(`Synced ${res.synced} offline sale(s)`);
      }
      if (res.failed > 0 && res.synced === 0) {
        showToast("Pending sales still waiting for internet/server");
      }
    } finally {
      setSyncing(false);
      void refreshPendingCount();
    }
  }, [refreshPendingCount, showToast]);

  useEffect(() => {
    setCart(getMobilePosCart<CartItem>());
    void refreshPendingCount();
  }, [refreshPendingCount]);

  useEffect(() => {
    saveMobilePosCart(cart);
  }, [cart]);

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      void runPendingSync();
    };
    const onOffline = () => {
      setOnline(false);
      showToast("Offline mode enabled (Local Mode)");
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [runPendingSync, showToast]);

  useEffect(() => {
    if (online) {
      void runPendingSync();
    }
  }, [online, runPendingSync]);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;
    const sendHeartbeat = async () => {
      try {
        const res = await fetch("/api/staff/ping", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            deviceId: getOrCreateStaffTrackingDeviceId(),
            deviceLabel: getStaffTrackingDeviceLabel(),
          }),
        });
        if (!cancelled) {
          setConnectionState(res.ok ? "ONLINE" : "DISCONNECTED");
        }
      } catch {
        if (!cancelled) setConnectionState("DISCONNECTED");
      }
    };
    void sendHeartbeat();
    timer = setInterval(() => {
      void sendHeartbeat();
    }, 10_000);
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, []);

  const q = search.trim().toLowerCase();

  const filteredPhones = useMemo(() => {
    if (!gridData?.smartphones?.length) return [];
    if (!q) return gridData.smartphones.slice(0, 40);
    return gridData.smartphones
      .filter((s) => {
        const blob = `${s.productName} ${s.brandName} ${s.imei ?? ""}`.toLowerCase();
        return blob.includes(q);
      })
      .slice(0, 40);
  }, [gridData, q]);

  const filteredAccessories = useMemo(() => {
    if (!gridData?.accessories?.length) return [];
    if (!q) return gridData.accessories.slice(0, 30);
    return gridData.accessories.filter((a) => a.name.toLowerCase().includes(q)).slice(0, 30);
  }, [gridData, q]);

  const addPhoneFromGrid = useCallback(
    (s: GridPhone) => {
      if (cart.some((c) => !c.isAccessory && c.inventoryId === s.inventoryId)) {
        showToast("Already in cart");
        return;
      }
      setPending({
        model: s.productName,
        imei: s.imei,
        variantId: s.variantId,
        inventoryId: s.inventoryId,
        cost: s.costPrice ?? 0,
        defaultPrice: s.price,
      });
      setPriceDraft(String(s.price));
    },
    [cart, showToast]
  );

  const addAccessoryFromGrid = useCallback(
    (acc: GridAccessory, opts?: { silent?: boolean }) => {
      if (acc.stockQuantity < 1) {
        showToast("Out of stock");
        return;
      }
      const existing = cartRef.current.find((c) => c.isAccessory && c.accessoryProductId === acc.id);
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
      if (!opts?.silent) showToast(`${acc.name} added`);
    },
    [showToast]
  );

  const quickAddAccessoryByKeyword = useCallback(
    (keyword: string) => {
      if (!gridData?.accessories?.length) {
        showToast("Loading products…");
        return;
      }
      const k = keyword.toLowerCase();
      const match = gridData.accessories.find((a) => a.name.toLowerCase().includes(k));
      if (match) addAccessoryFromGrid(match);
      else showToast(`No “${keyword}” in stock list`);
    },
    [gridData, showToast, addAccessoryFromGrid]
  );

  const handleScannedBarcode = useCallback(
    async (raw: string) => {
      const code = raw.trim();
      if (!code) return;
      try {
        const res = await fetch(`/api/pos/lookup?code=${encodeURIComponent(code)}`, { credentials: "include" });
        const data = await res.json();
        if (!res.ok || !data.found) {
          showToast(data.error === "Out of stock" ? "Out of stock" : "Product not found");
          return;
        }
        if (data.type === "accessory" && data.item) {
          addAccessoryFromGrid(data.item as GridAccessory, { silent: true });
          playScanBeep();
          return;
        }
        const item = data.item as Record<string, unknown>;
        const imei = item.imei as string | null;
        const invId = item.id as number;
        const prev = cartRef.current;
        if (imei && prev.some((x) => !x.isAccessory && x.imei === imei)) {
          showToast("Already in cart");
          return;
        }
        if (prev.some((x) => !x.isAccessory && x.inventoryId === invId)) {
          showToast("Already in cart");
          return;
        }
        const priceRaw = item.price;
        const cost = Number(item.costPrice ?? item.purchasePrice ?? 0);
        const model = String(item.productName ?? item.model ?? "Item");
        if (typeof priceRaw === "number" && priceRaw >= 0) {
          setCart((p) => [
            ...p,
            {
              id: crypto.randomUUID(),
              model,
              imei,
              price: priceRaw,
              cost,
              profit: priceRaw - cost,
              variantId: item.variantId as number,
              inventoryId: invId,
            },
          ]);
          playScanBeep();
          return;
        }
        setPending({
          model,
          imei,
          variantId: item.variantId as number,
          inventoryId: invId,
          cost,
          defaultPrice: 0,
        });
        setPriceDraft("0");
        playScanBeep();
      } catch {
        const cached = await getCachedImei(code);
        if (!cached) {
          showToast("Product not found");
          return;
        }
        if (cartRef.current.some((x) => !x.isAccessory && x.imei === cached.imei)) {
          showToast("Already in cart");
          return;
        }
        setPending({
          model: cached.productName,
          imei: cached.imei,
          variantId: cached.variantId,
          inventoryId: cached.inventoryId,
          cost: cached.costPrice,
          defaultPrice: cached.price,
        });
        setPriceDraft(String(cached.price));
        playScanBeep();
      }
    },
    [addAccessoryFromGrid, showToast]
  );

  const lookupByCode = useCallback(async () => {
    const c = search.trim();
    if (!c || lookupBusy) return;
    setLookupBusy(true);
    try {
      const res = await fetch(`/api/pos/lookup?code=${encodeURIComponent(c)}`, { credentials: "include" });
      const data = await res.json();
      if (!res.ok || !data.found) {
        showToast(data.error === "Out of stock" ? "Out of stock" : "Product not found");
        return;
      }
      if (data.type === "accessory" && data.item) {
        addAccessoryFromGrid(data.item as GridAccessory);
        return;
      }
      const { item } = data;
      const price = item.price ?? item.variant?.defaultSalePrice ?? 0;
      const cost = item.costPrice ?? item.purchasePrice ?? 0;
      const model = item.productName ?? `${item.variant?.product?.name ?? "Phone"} — ${item.variant?.sku ?? ""}`;
      const imei = item.imei as string | null;
      if (cart.some((x) => !x.isAccessory && imei && x.imei === imei)) {
        showToast("Already in cart");
        return;
      }
      setPending({
        model,
        imei,
        variantId: item.variantId,
        inventoryId: item.id,
        cost,
        defaultPrice: price,
      });
      setPriceDraft(String(price));
    } catch {
      const cached = await getCachedImei(c);
      if (cached) {
        setPending({
          model: cached.productName,
          imei: cached.imei,
          variantId: cached.variantId,
          inventoryId: cached.inventoryId,
          cost: cached.costPrice,
          defaultPrice: cached.price,
        });
        setPriceDraft(String(cached.price));
        showToast("Loaded from offline cache");
      } else {
        showToast("Lookup failed");
      }
    } finally {
      setLookupBusy(false);
    }
  }, [search, lookupBusy, cart, showToast, addAccessoryFromGrid]);

  const confirmPendingPhone = useCallback(() => {
    if (!pending) return;
    const p = parseFloat(priceDraft);
    if (!Number.isFinite(p) || p < 0) {
      showToast("Enter a valid price");
      return;
    }
    setCart((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        model: pending.model,
        imei: pending.imei,
        price: p,
        cost: pending.cost,
        profit: p - pending.cost,
        variantId: pending.variantId,
        inventoryId: pending.inventoryId,
      },
    ]);
    setPending(null);
    setPriceDraft("");
    showToast("Added to cart");
    searchRef.current?.focus();
  }, [pending, priceDraft, showToast]);

  const removeLine = useCallback((id: string) => {
    setCart((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const bumpAccessoryQty = useCallback((id: string, delta: number) => {
    setCart((prev) =>
      prev.map((c) => {
        if (c.id !== id || !c.isAccessory || !c.accessoryProductId) return c;
        const unitP = c.price / (c.quantity ?? 1);
        const unitC = c.cost / (c.quantity ?? 1);
        const qty = Math.max(1, (c.quantity ?? 1) + delta);
        return {
          ...c,
          quantity: qty,
          price: unitP * qty,
          cost: unitC * qty,
          profit: unitP * qty - unitC * qty,
        };
      })
    );
  }, []);

  const subtotal = cart.reduce((s, c) => s + c.price, 0);
  const appliedDiscount = canDiscount ? Math.max(0, Math.min(discount, subtotal)) : 0;
  const total = Math.max(0, subtotal - appliedDiscount);

  const completeSale = useCallback(async () => {
    if (cart.length === 0 || completing || !adminControl.posEnabled || !adminControl.salesEnabled) return;
    if (activeCampaign) {
      const phone = walkInPhone.trim().replace(/\D/g, "");
      if (phone.length < 4) {
        showToast("Phone required for Lucky Draw");
        return;
      }
    }
    setCompleting(true);
    try {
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
        if (c.isAccessory && c.accessoryProductId) {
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
        showToast("Add at least one item");
        setCompleting(false);
        return;
      }
      const salePayload = {
        customerName: walkInName.trim() || "Walk-in",
        customerPhone: walkInPhone.trim() || undefined,
        customerPhoneOverride: activeCampaign ? walkInPhone.trim() : undefined,
        customerType: "WALK_IN",
        invoiceNo: `POS-${Date.now().toString(36).toUpperCase().slice(-6)}`,
        date: new Date().toISOString().split("T")[0],
        paidAmount: total,
        paymentMethod: "Cash",
        lines,
        accessoryLines,
        usedPhoneLines,
        discount: appliedDiscount,
        luckyDrawContribution: activeCampaign ? activeCampaign.fundPerSale : 0,
      };

      if (!isOnline()) {
        await savePendingSale(salePayload);
        setCart([]);
        clearMobilePosCart();
        setWalkInName("");
        setWalkInPhone("");
        await refreshPendingCount();
        showToast("Saved offline (Pending sync)");
        return;
      }

      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(salePayload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Sale failed");
      }
      const sale = await res.json();
      setCart([]);
      clearMobilePosCart();
      setWalkInName("");
      setWalkInPhone("");
      router.push(`/sales/${sale.id}`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Failed");
    } finally {
      setCompleting(false);
    }
  }, [
    cart,
    completing,
    adminControl.posEnabled,
    adminControl.salesEnabled,
    subtotal,
    total,
    appliedDiscount,
    walkInName,
    walkInPhone,
    activeCampaign,
    showToast,
    refreshPendingCount,
  ]);

  return (
    <div className="relative h-full w-full bg-slate-100">
      <div className="mx-auto w-full max-w-[420px] h-full flex flex-col min-h-0">
      {scannerOpen && (
        <MobileBarcodeScanner
          onScan={handleScannedBarcode}
          onClose={() => setScannerOpen(false)}
        />
      )}
      {toast && (
        <div className="fixed top-14 left-3 right-3 z-[60] rounded-xl bg-slate-900 text-white text-sm px-4 py-3 text-center shadow-lg">
          {toast}
        </div>
      )}

      {/* TOP: search + scan */}
      <header className="shrink-0 border-b border-slate-200 bg-white px-3 pt-3 pb-2 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <h1 className="text-sm font-semibold text-slate-900">Staff POS</h1>
          <span
            className={`inline-flex items-center rounded-full px-2 py-1 font-semibold ${
              online ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
            }`}
          >
            {online ? "Online 🟢" : "Offline 🔴 (Local Mode)"}
          </span>
          <span
            className={`inline-flex items-center rounded-full px-2 py-1 font-semibold ${
              connectionState === "ONLINE" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
            }`}
          >
            {connectionState === "ONLINE" ? "🟢 Online" : "🔴 Disconnected"}
          </span>
          <div className="flex items-center gap-2">
            {pendingSyncCount > 0 && (
              <span className="rounded-full bg-amber-100 text-amber-700 px-2 py-1 font-semibold">
                Pending sync: {pendingSyncCount}
              </span>
            )}
            {online && pendingSyncCount > 0 && (
              <button
                type="button"
                onClick={() => void runPendingSync()}
                disabled={syncing}
                className="rounded-md border border-slate-200 px-2 py-1 text-slate-700"
              >
                {syncing ? "Syncing…" : "Sync now"}
              </button>
            )}
          </div>
        </div>
        <div className="relative w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 pointer-events-none" />
          <input
            ref={searchRef}
            type="text"
            enterKeyHint="search"
            inputMode="text"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Search item or IMEI"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && lookupByCode()}
            className="w-full min-h-[50px] pl-11 pr-11 rounded-xl border border-slate-200 bg-white text-base text-slate-900 shadow-sm focus:ring-2 focus:ring-slate-900 focus:border-slate-900 outline-none"
          />
          {search.trim() ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            disabled={!canUseScanner}
            className="min-h-[50px] rounded-xl border-2 border-emerald-600 bg-emerald-50 text-emerald-900 font-semibold text-sm flex items-center justify-center gap-2 active:bg-emerald-100"
          >
            <Barcode className="w-5 h-5 shrink-0" strokeWidth={2} />
            Scan Barcode
          </button>
          <button
            type="button"
            onClick={lookupByCode}
            disabled={lookupBusy || !search.trim()}
            className="min-h-[50px] rounded-xl bg-slate-900 text-white font-semibold text-sm disabled:opacity-40 active:opacity-90"
          >
            {lookupBusy ? "…" : "Add Item Manually"}
          </button>
        </div>
      </header>

      {/* MIDDLE: quick add + product list */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="shrink-0 px-3 py-2 flex flex-wrap gap-2 border-b border-slate-200/80 bg-white">
          {QUICK_ADD_LABELS.map((label) => (
            <button
              key={label}
              type="button"
              onClick={() => quickAddAccessoryByKeyword(label)}
              className="min-h-[44px] px-3 rounded-full border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-800 active:bg-slate-100"
            >
              + {label}
            </button>
          ))}
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-2 space-y-0 bg-white">
          {filteredPhones.map((s) => (
            <div
              key={`p-${s.inventoryId}`}
              className="flex items-center justify-between gap-2 py-2.5 border-b border-slate-100"
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900 text-[15px] leading-snug">{s.productName}</p>
                <p className="text-xs text-slate-500">{s.brandName}</p>
                {s.imei && <p className="text-[11px] font-mono text-slate-600 truncate">{s.imei}</p>}
                <p className="text-sm font-bold text-slate-900 tabular-nums">
                  <SecureStaffPrice allowed={canViewPrice}>{formatCurrency(s.price)}</SecureStaffPrice>
                </p>
              </div>
              <button
                type="button"
                onClick={() => addPhoneFromGrid(s)}
                className="shrink-0 min-h-[50px] min-w-[50px] rounded-xl bg-emerald-600 text-white flex items-center justify-center active:bg-emerald-700"
                aria-label="Add product"
              >
                <Plus className="w-7 h-7" strokeWidth={2.5} />
              </button>
            </div>
          ))}
          {filteredAccessories.map((a) => (
            <div
              key={`a-${a.id}`}
              className="flex items-center justify-between gap-2 py-2.5 border-b border-slate-100"
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900 text-[15px]">{a.name}</p>
                <p className="text-xs text-slate-500">Stock {a.stockQuantity}</p>
                <p className="text-sm font-bold text-slate-900 tabular-nums">
                  <SecureStaffPrice allowed={canViewPrice}>{formatCurrency(a.salePrice)}</SecureStaffPrice>
                </p>
              </div>
              <button
                type="button"
                onClick={() => addAccessoryFromGrid(a)}
                disabled={a.stockQuantity < 1}
                className="shrink-0 min-h-[50px] min-w-[50px] rounded-xl bg-emerald-600 text-white flex items-center justify-center disabled:opacity-40 active:bg-emerald-700"
                aria-label="Add accessory"
              >
                <Plus className="w-7 h-7" strokeWidth={2.5} />
              </button>
            </div>
          ))}
          {gridLoading && (
            <p className="text-sm text-slate-500 py-8 text-center">Loading items...</p>
          )}
          {!gridLoading && gridData && filteredPhones.length === 0 && filteredAccessories.length === 0 && (
            <p className="text-sm text-slate-500 py-8 text-center">No matches — search or scan.</p>
          )}
        </div>
      </div>

      {/* BOTTOM: pending, cart, walk-in, total, complete */}
      <footer className="shrink-0 border-t border-slate-200 bg-white shadow-[0_-6px_24px_rgba(15,23,42,0.08)] flex flex-col max-h-[48vh] min-h-0 pb-24">
        {pending && (
          <div className="shrink-0 border-b border-indigo-200 bg-indigo-50 px-3 py-2 space-y-2">
            <p className="font-semibold text-slate-900 text-sm">{pending.model}</p>
            {pending.imei && <p className="text-xs font-mono text-slate-600">{pending.imei}</p>}
            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="Price PKR"
              value={priceDraft}
              onChange={(e) => setPriceDraft(e.target.value)}
              className="w-full min-h-[50px] px-3 rounded-xl border border-slate-200 text-lg font-bold text-slate-900 bg-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPending(null)}
                className="min-h-[50px] rounded-xl border border-slate-300 bg-white font-semibold text-slate-800 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmPendingPhone}
                className="min-h-[50px] rounded-xl bg-indigo-600 text-white font-bold text-sm"
              >
                Add to cart
              </button>
            </div>
          </div>
        )}

        <div className="shrink-0 px-3 pt-2 space-y-1.5 max-h-[22vh] overflow-y-auto">
          {cart.length > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs font-semibold text-rose-600"
              >
                Clear cart
              </button>
            </div>
          )}
          {cart.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-2">Cart empty</p>
          ) : (
            cart.map((c) => (
              <div
                key={c.id}
                className="flex items-center gap-2 py-1.5 border-b border-slate-100 last:border-0"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900 text-sm leading-tight truncate">{c.model}</p>
                  {!c.isAccessory && c.imei && (
                    <p className="text-[10px] font-mono text-slate-500 truncate">{c.imei}</p>
                  )}
                </div>
                {c.isAccessory ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => bumpAccessoryQty(c.id, -1)}
                      className="min-h-[44px] min-w-[44px] rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center"
                    >
                      <Minus className="w-5 h-5" />
                    </button>
                    <span className="text-sm font-bold w-6 text-center tabular-nums">{c.quantity ?? 1}</span>
                    <button
                      type="button"
                      onClick={() => bumpAccessoryQty(c.id, 1)}
                      className="min-h-[44px] min-w-[44px] rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                ) : null}
                <span className="text-sm font-bold tabular-nums text-slate-900 shrink-0 w-[4.5rem] text-right">
                  <SecureStaffPrice allowed={canViewPrice}>{formatCurrency(c.price)}</SecureStaffPrice>
                </span>
                <button
                  type="button"
                  onClick={() => removeLine(c.id)}
                  className="shrink-0 min-h-[44px] min-w-[44px] rounded-lg flex items-center justify-center text-rose-600 bg-rose-50"
                  aria-label="Remove"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="shrink-0 px-3 py-2 space-y-2 border-t border-slate-100 bg-slate-50">
          {canAddCustomer && activeCampaign ? (
            <input
              type="text"
              inputMode="tel"
              autoComplete="tel"
              placeholder="Customer phone (Lucky Draw)"
              value={walkInPhone}
              onChange={(e) => setWalkInPhone(e.target.value)}
              className="w-full min-h-[50px] px-3 rounded-xl border border-slate-200 text-base bg-white"
            />
          ) : canAddCustomer ? (
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Name (opt.)"
                value={walkInName}
                onChange={(e) => setWalkInName(e.target.value)}
                className="min-h-[50px] px-2 rounded-xl border border-slate-200 text-sm bg-white"
              />
              <input
                type="text"
                inputMode="tel"
                autoComplete="tel"
                placeholder="Phone (opt.)"
                value={walkInPhone}
                onChange={(e) => setWalkInPhone(e.target.value)}
                className="min-h-[50px] px-2 rounded-xl border border-slate-200 text-sm bg-white"
              />
            </div>
          ) : null}
          {canViewPrice ? (
            <>
              <div className="flex justify-between items-center gap-2">
                <span className="text-slate-600 text-sm font-medium">Subtotal</span>
                <span className="text-sm font-semibold tabular-nums text-slate-900">
                  {formatCurrency(subtotal)}
                </span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-slate-600 text-sm font-medium">Discount</span>
                {canDiscount ? (
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={discount === 0 ? "" : discount}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === "") {
                        setDiscount(0);
                        return;
                      }
                      const n = parseFloat(v);
                      if (!Number.isNaN(n)) {
                        setDiscount(Math.max(0, Math.min(n, subtotal)));
                      }
                    }}
                    onBlur={() => {
                      setDiscount((d) => Math.max(0, Math.min(d, subtotal)));
                    }}
                    className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-sm text-right tabular-nums"
                  />
                ) : (
                  <span className="text-sm font-semibold tabular-nums text-slate-900">0</span>
                )}
              </div>
            </>
          ) : (
            <div className="flex justify-between items-center gap-2">
              <span className="text-slate-600 text-sm font-medium">Subtotal</span>
              <span className="text-sm font-semibold tabular-nums text-slate-900">
                <SecureStaffPrice allowed={false}>{formatCurrency(subtotal)}</SecureStaffPrice>
              </span>
            </div>
          )}
          <div className="flex justify-between items-baseline gap-2">
            <span className="text-slate-600 text-sm font-medium">Total</span>
            <span className="text-2xl font-bold tabular-nums text-slate-900">
              <SecureStaffPrice allowed={canViewPrice}>{formatCurrency(total)}</SecureStaffPrice>
            </span>
          </div>
        </div>
      </footer>
      </div>

      <div className="pointer-events-none fixed left-0 right-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))] z-[55] px-3">
        <div className="mx-auto w-full max-w-[420px] pointer-events-auto">
          <button
            type="button"
            onClick={completeSale}
            disabled={
              completing ||
              cart.length === 0 ||
              permsLoading ||
              permissions?.pos === false ||
              !adminControl.posEnabled ||
              !adminControl.salesEnabled
            }
            className="w-full min-h-[54px] rounded-xl bg-slate-900 text-white font-bold text-lg disabled:opacity-40 active:opacity-95 shadow-lg"
          >
            {completing ? "…" : "Complete Sale"}
          </button>
        </div>
      </div>
    </div>
  );
}

export const StaffMobilePOS = memo(StaffMobilePOSInner);
