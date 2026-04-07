"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Minus, Plus, ShoppingCart, Trash2, WifiOff } from "lucide-react";
import { isStaff } from "@/lib/staff-mode";
import { maxDiscountAmountForSubtotal } from "@/lib/staff-pos-permissions-shared";
import { enqueueOfflinePosSale } from "@/lib/offline-pos-queue";
import {
  filterCachedProducts,
  loadPosProductCatalog,
  savePosProductCatalog,
} from "@/lib/offline-pos-products-cache";
import {
  useEffectiveStaffPosPermissions,
  useStaffPosPermissions,
} from "@/components/staff/StaffPosPermissionsProvider";
import { APPROVAL_RESULT_WINDOW_EVENT } from "@/lib/staff-shop-realtime";

type StaffPosProduct = {
  id: string;
  type: "mobile" | "tablet" | "used_phone" | "accessory";
  name: string;
  displayName: string;
  salePrice: number;
  stockQuantity: number;
  variantId?: number;
  accessoryProductId?: number;
  usedPhoneId?: number;
  sku?: string;
  purchasePrice?: number;
  trackIMEI?: boolean;
};

type CartLineAccessory = {
  key: string;
  kind: "accessory";
  name: string;
  accessoryProductId: number;
  quantity: number;
  unitPrice: number;
  listUnitPrice: number;
};

type CartLinePhone = {
  key: string;
  kind: "phone";
  name: string;
  variantId: number;
  imei: string;
  unitPrice: number;
  listUnitPrice: number;
};

type CartLineUsed = {
  key: string;
  kind: "used";
  name: string;
  usedPhoneId: number;
  unitPrice: number;
  listUnitPrice: number;
};

type CartLine = CartLineAccessory | CartLinePhone | CartLineUsed;

function money(n: number) {
  return (Number.isFinite(n) ? n : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

export default function StaffPosPage() {
  const router = useRouter();
  const posEff = useEffectiveStaffPosPermissions();
  const { isOnline, pendingOfflineSales, refreshPendingCount, loading: posPermLoading } =
    useStaffPosPermissions();
  const [products, setProducts] = useState<StaffPosProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [walkInName, setWalkInName] = useState("Walk-in");
  const [walkInPhone, setWalkInPhone] = useState("");
  const [simpleMode, setSimpleMode] = useState(false);
  const [discountInput, setDiscountInput] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"Cash" | "Bank">("Cash");
  const [offlineQueuedMsg, setOfflineQueuedMsg] = useState<string | null>(null);
  const [offlineImeiProduct, setOfflineImeiProduct] = useState<StaffPosProduct | null>(null);
  const [offlineImeiInput, setOfflineImeiInput] = useState("");
  const [imeiModal, setImeiModal] = useState<{
    product: StaffPosProduct;
    imeis: { id: number; imei: string | null }[];
    loading: boolean;
  } | null>(null);
  const [approvalSettings, setApprovalSettings] = useState<{
    requireDiscountApproval: boolean;
    requirePriceEditApproval: boolean;
  } | null>(null);
  const [discountApprovalRequestId, setDiscountApprovalRequestId] = useState<number | null>(null);
  const [priceEditApprovalRequestId, setPriceEditApprovalRequestId] = useState<number | null>(null);
  const [discountApprovalPendingId, setDiscountApprovalPendingId] = useState<number | null>(null);
  const [priceApprovalPendingId, setPriceApprovalPendingId] = useState<number | null>(null);
  const [approvalBanner, setApprovalBanner] = useState<string | null>(null);
  const discountPendingRef = React.useRef<number | null>(null);
  const pricePendingRef = React.useRef<number | null>(null);

  const canViewCost = posEff?.canViewCostPrice === true && !simpleMode;
  const canGiveDiscount = posEff?.canGiveDiscount !== false;
  const maxDiscPct = posEff?.maxDiscountPercent ?? 100;

  useEffect(() => {
    if (!canGiveDiscount) setDiscountInput("");
  }, [canGiveDiscount]);

  useEffect(() => {
    discountPendingRef.current = discountApprovalPendingId;
  }, [discountApprovalPendingId]);
  useEffect(() => {
    pricePendingRef.current = priceApprovalPendingId;
  }, [priceApprovalPendingId]);

  useEffect(() => {
    if (!isOnline) return;
    void fetch("/api/approval/settings", { credentials: "include", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j && typeof j === "object") {
          setApprovalSettings({
            requireDiscountApproval: j.requireDiscountApproval === true,
            requirePriceEditApproval: j.requirePriceEditApproval === true,
          });
        }
      })
      .catch(() => {});
  }, [isOnline]);

  useEffect(() => {
    const h = (e: Event) => {
      const d = (e as CustomEvent<{ requestId: number; status: string; type: string }>).detail;
      if (!d || typeof d.requestId !== "number" || typeof d.status !== "string") return;
      if (d.type === "DISCOUNT" && discountPendingRef.current === d.requestId) {
        setDiscountApprovalPendingId(null);
        if (d.status === "APPROVED") {
          setDiscountApprovalRequestId(d.requestId);
          setApprovalBanner(null);
        } else setApprovalBanner("Admin rejected the discount request.");
      }
      if (d.type === "PRICE_EDIT" && pricePendingRef.current === d.requestId) {
        setPriceApprovalPendingId(null);
        if (d.status === "APPROVED") {
          setPriceEditApprovalRequestId(d.requestId);
          setApprovalBanner(null);
        } else setApprovalBanner("Admin rejected the price change request.");
      }
    };
    window.addEventListener(APPROVAL_RESULT_WINDOW_EVENT, h as EventListener);
    return () => window.removeEventListener(APPROVAL_RESULT_WINDOW_EVENT, h as EventListener);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/auth/me", { credentials: "include", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d && typeof d.role === "string") {
          setSimpleMode(isStaff(d.role));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (!isOnline) {
        const cache = loadPosProductCatalog();
        const raw = (cache?.products ?? []) as StaffPosProduct[];
        setProducts(filterCachedProducts(raw, search));
        if (raw.length === 0) {
          setError("No cached products. Open POS once online to download the catalog.");
        }
        setLoading(false);
        return;
      }

      if (!posPermLoading && posEff?.canSell === false) {
        setProducts([]);
        setLoading(false);
        return;
      }

      const prod = await fetch(
        `/api/staff/pos/products?q=${encodeURIComponent(search.trim())}`,
        { credentials: "include", cache: "no-store" }
      );
      if (!prod.ok) {
        const j = await prod.json().catch(() => ({}));
        setError(typeof j.error === "string" ? j.error : "Could not load products");
        setProducts([]);
        return;
      }
      const list = (await prod.json()) as StaffPosProduct[];
      const arr = Array.isArray(list) ? list : [];
      setProducts(arr);
      if (arr.length > 0) savePosProductCatalog(arr);
    } catch {
      setError("Network error");
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [search, isOnline, posPermLoading, posEff?.canSell]);

  useEffect(() => {
    const t = window.setTimeout(() => void load(), search.trim() ? 280 : 0);
    return () => window.clearTimeout(t);
  }, [load, search]);

  const cartTotal = useMemo(
    () =>
      cart.reduce((sum, line) => {
        if (line.kind === "accessory") return sum + line.quantity * line.unitPrice;
        return sum + line.unitPrice;
      }, 0),
    [cart]
  );

  const discountAmount = useMemo(() => {
    if (!canGiveDiscount) return 0;
    const n = Math.max(0, parseFloat(discountInput.replace(/,/g, "")) || 0);
    const cap = maxDiscountAmountForSubtotal(cartTotal, maxDiscPct);
    return Math.min(n, cartTotal, cap);
  }, [discountInput, cartTotal, canGiveDiscount, maxDiscPct]);

  useEffect(() => {
    setDiscountApprovalRequestId(null);
    setDiscountApprovalPendingId(null);
    setApprovalBanner(null);
  }, [discountAmount]);

  useEffect(() => {
    setPriceEditApprovalRequestId(null);
    setPriceApprovalPendingId(null);
  }, [cart]);

  const listLineTotal = useMemo(
    () =>
      cart.reduce((sum, line) => {
        if (line.kind === "accessory") {
          const a = line as CartLineAccessory;
          return sum + a.quantity * (a.listUnitPrice ?? a.unitPrice);
        }
        const lu = (line as CartLinePhone | CartLineUsed).listUnitPrice ?? line.unitPrice;
        return sum + lu;
      }, 0),
    [cart]
  );

  const needsDiscountApproval =
    approvalSettings?.requireDiscountApproval === true && canGiveDiscount && discountAmount > 0.01;
  const needsPriceApproval =
    approvalSettings?.requirePriceEditApproval === true &&
    !simpleMode &&
    cart.length > 0 &&
    Math.abs(listLineTotal - cartTotal) > 0.05;
  const approvalOfflineBlock =
    !isOnline && ((needsDiscountApproval && discountAmount > 0.01) || needsPriceApproval);

  const payableTotal = useMemo(
    () => Math.max(0, cartTotal - discountAmount),
    [cartTotal, discountAmount]
  );

  const addAccessory = (p: StaffPosProduct) => {
    if (!p.accessoryProductId) return;
    const key = `a-${p.accessoryProductId}`;
    setCart((prev) => {
      const i = prev.findIndex((x) => x.kind === "accessory" && x.accessoryProductId === p.accessoryProductId);
      if (i >= 0) {
        const next = [...prev] as CartLine[];
        const cur = next[i] as CartLineAccessory;
        if (cur.quantity >= p.stockQuantity) return prev;
        next[i] = { ...cur, quantity: cur.quantity + 1 };
        return next;
      }
      return [
        ...prev,
        {
          key,
          kind: "accessory",
          name: p.displayName,
          accessoryProductId: p.accessoryProductId,
          quantity: 1,
          unitPrice: p.salePrice,
          listUnitPrice: p.salePrice,
        },
      ];
    });
  };

  const openPhonePicker = async (p: StaffPosProduct) => {
    if (!p.variantId || !p.trackIMEI) return;
    if (!isOnline) {
      setOfflineImeiProduct(p);
      setOfflineImeiInput("");
      return;
    }
    setImeiModal({ product: p, imeis: [], loading: true });
    try {
      const res = await fetch(
        `/api/inventory?status=IN_STOCK&variantId=${p.variantId}`,
        { credentials: "include" }
      );
      const items = res.ok ? ((await res.json()) as { id: number; imei: string | null }[]) : [];
      const imeis = items.filter((i) => i.imei && String(i.imei).length >= 14);
      setImeiModal({ product: p, imeis, loading: false });
    } catch {
      setImeiModal(null);
    }
  };

  const addPhoneWithImei = (p: StaffPosProduct, imei: string) => {
    if (!p.variantId) return;
    setCart((prev) => [
      ...prev,
      {
        key: `p-${p.variantId}-${imei}`,
        kind: "phone",
        name: p.displayName,
        variantId: p.variantId,
        imei,
        unitPrice: p.salePrice,
        listUnitPrice: p.salePrice,
      },
    ]);
    setImeiModal(null);
  };

  const addNonImeiPhone = (p: StaffPosProduct) => {
    if (!p.variantId || p.trackIMEI) return;
    setCart((prev) => [
      ...prev,
      {
        key: `p-${p.variantId}-bulk-${Date.now()}`,
        kind: "phone",
        name: `${p.displayName} (×1)`,
        variantId: p.variantId,
        imei: "",
        unitPrice: p.salePrice,
        listUnitPrice: p.salePrice,
      },
    ]);
  };

  /** Strict staff: skip IMEI picker; server assigns an in-stock unit. */
  const addPhoneSimple = (p: StaffPosProduct) => {
    if (!p.variantId) return;
    setCart((prev) => [
      ...prev,
      {
        key: `p-${p.variantId}-simple-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        kind: "phone",
        name: `${p.displayName} (×1)`,
        variantId: p.variantId,
        imei: "",
        unitPrice: p.salePrice,
        listUnitPrice: p.salePrice,
      },
    ]);
  };

  const addUsed = (p: StaffPosProduct) => {
    if (!p.usedPhoneId) return;
    setCart((prev) => {
      if (prev.some((l) => l.kind === "used" && l.usedPhoneId === p.usedPhoneId)) return prev;
      return [
        ...prev,
        {
          key: `u-${p.usedPhoneId}`,
          kind: "used",
          name: p.displayName,
          usedPhoneId: p.usedPhoneId,
          unitPrice: p.salePrice,
          listUnitPrice: p.salePrice,
        },
      ];
    });
  };

  const removeLine = (key: string) => setCart((prev) => prev.filter((l) => l.key !== key));

  const setAccessoryQty = (key: string, qty: number) => {
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.key !== key || l.kind !== "accessory") return l;
          const a = l as CartLineAccessory;
          const nextQty = Math.min(Math.max(0, qty), 999);
          if (nextQty <= 0) return null;
          return { ...a, quantity: nextQty };
        })
        .filter((x): x is CartLine => x != null)
    );
  };

  const setLineUnitPrice = (key: string, raw: string) => {
    const n = Math.max(0, parseFloat(raw.replace(/,/g, "")) || 0);
    setCart((prev) =>
      prev.map((l) => {
        if (l.key !== key) return l;
        if (l.kind === "phone" || l.kind === "used") return { ...l, unitPrice: n };
        return l;
      })
    );
  };

  const handleProductTap = (p: StaffPosProduct) => {
    if (p.type === "accessory") {
      addAccessory(p);
      return;
    }
    if (p.type === "used_phone") {
      addUsed(p);
      return;
    }
    if (simpleMode) {
      addPhoneSimple(p);
      return;
    }
    if (p.trackIMEI) void openPhonePicker(p);
    else addNonImeiPhone(p);
  };

  const buildCheckoutPayload = () => {
    const lines: { variantId: number; imei?: string; salePrice: number }[] = [];
    const accessoryLines: { accessoryProductId: number; quantity: number; salePrice: number }[] = [];
    const usedPhoneLines: { usedPhoneId: number; salePrice: number }[] = [];

    for (const line of cart) {
      if (line.kind === "phone") {
        lines.push({
          variantId: line.variantId,
          ...(line.imei ? { imei: line.imei } : {}),
          salePrice: line.unitPrice,
        });
      } else if (line.kind === "accessory") {
        accessoryLines.push({
          accessoryProductId: line.accessoryProductId,
          quantity: line.quantity,
          salePrice: line.unitPrice,
        });
      } else if (line.kind === "used") {
        usedPhoneLines.push({ usedPhoneId: line.usedPhoneId, salePrice: line.unitPrice });
      }
    }

    return {
      customerName: walkInName.trim() || "Walk-in",
      customerPhone: walkInPhone.trim() || undefined,
      customerType: "WALK_IN",
      paymentMethod,
      paidAmount: payableTotal,
      discount: discountAmount,
      lines,
      accessoryLines,
      usedPhoneLines,
      ...(discountApprovalRequestId != null ? { discountApprovalRequestId } : {}),
      ...(priceEditApprovalRequestId != null ? { priceEditApprovalRequestId } : {}),
    };
  };

  const requestDiscountApproval = async () => {
    setApprovalBanner(null);
    setError(null);
    try {
      const r = await fetch("/api/approval/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          type: "DISCOUNT",
          value: discountAmount,
          cartSubtotal: cartTotal,
        }),
      });
      const j = (await r.json().catch(() => ({}))) as { id?: number; error?: string };
      if (!r.ok) {
        setError(typeof j.error === "string" ? j.error : "Request failed");
        return;
      }
      if (typeof j.id === "number") {
        setDiscountApprovalPendingId(j.id);
        setApprovalBanner("Waiting for admin approval…");
      }
    } catch {
      setError("Network error");
    }
  };

  const requestPriceApproval = async () => {
    setApprovalBanner(null);
    setError(null);
    const payload = buildCheckoutPayload();
    try {
      const r = await fetch("/api/approval/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          type: "PRICE_EDIT",
          cart: {
            lines: payload.lines,
            accessoryLines: payload.accessoryLines,
            usedPhoneLines: payload.usedPhoneLines,
          },
        }),
      });
      const j = (await r.json().catch(() => ({}))) as { id?: number; error?: string };
      if (!r.ok) {
        setError(typeof j.error === "string" ? j.error : "Request failed");
        return;
      }
      if (typeof j.id === "number") {
        setPriceApprovalPendingId(j.id);
        setApprovalBanner("Waiting for admin approval for price change…");
      }
    } catch {
      setError("Network error");
    }
  };

  const checkoutBlocked =
    (needsDiscountApproval && discountApprovalRequestId == null) ||
    discountApprovalPendingId != null ||
    (needsPriceApproval && priceEditApprovalRequestId == null) ||
    priceApprovalPendingId != null ||
    approvalOfflineBlock;

  const checkout = async () => {
    if (cart.length === 0) return;
    if (posEff?.canSell === false) return;
    if (checkoutBlocked) return;
    setCheckoutLoading(true);
    setError(null);
    setOfflineQueuedMsg(null);
    try {
      if (!isOnline) {
        if (approvalOfflineBlock) {
          setError("Discount or price approval requires an internet connection.");
          return;
        }
        enqueueOfflinePosSale(buildCheckoutPayload() as unknown as Record<string, unknown>);
        refreshPendingCount();
        setCart([]);
        setDiscountInput("");
        setOfflineQueuedMsg("Sale saved on this device. It will sync when you are back online.");
        window.setTimeout(() => setOfflineQueuedMsg(null), 5000);
        return;
      }

      const invRes = await fetch("/api/sales/next-invoice-no", { credentials: "include" });
      const invJson = await invRes.json().catch(() => ({}));
      if (!invRes.ok) {
        setError(typeof invJson.error === "string" ? invJson.error : "Could not get invoice number");
        return;
      }
      const invoiceNo = invJson.invoiceNo;
      if (!invoiceNo) {
        setError("Invalid invoice response");
        return;
      }

      const body = { ...buildCheckoutPayload(), invoiceNo };

      const saleRes = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      const saleJson = await saleRes.json().catch(() => ({}));
      if (!saleRes.ok) {
        setError(typeof saleJson.error === "string" ? saleJson.error : "Checkout failed");
        return;
      }
      setCart([]);
      setDiscountInput("");
      const sid = saleJson?.id;
      // Always stay in the staff app after checkout — avoids a race before /api/auth/me sets simpleMode for STAFF.
      if (sid != null) {
        router.push(`/staff/history/${sid}`);
      } else {
        router.push("/staff/history");
      }
    } catch {
      setError("Checkout failed");
    } finally {
      setCheckoutLoading(false);
    }
  };

  if (!posPermLoading && !isOnline && !posEff) {
    return (
      <div className="min-h-[100dvh] bg-slate-950 text-white flex flex-col items-center justify-center px-6 pb-24">
        <WifiOff className="h-10 w-10 text-amber-400/90 mb-3" aria-hidden />
        <p className="text-center text-lg font-semibold text-white">Offline — permissions not loaded</p>
        <p className="mt-2 text-center text-sm text-white/55 max-w-sm">
          Connect to the internet once while signed in so this device can store your access. Then you can sell
          offline.
        </p>
        <Link
          href="/staff/dashboard"
          className="mt-6 rounded-xl bg-white/10 border border-white/15 px-6 py-3 text-sm font-medium text-white"
        >
          Back to dashboard
        </Link>
      </div>
    );
  }

  if (!posPermLoading && posEff && posEff.canSell === false) {
    return (
      <div className="min-h-[100dvh] bg-slate-950 text-white flex flex-col items-center justify-center px-6 pb-24">
        <p className="text-center text-lg font-semibold text-white">POS is disabled for your account</p>
        <p className="mt-2 text-center text-sm text-white/55 max-w-sm">
          Your shop admin has turned off sales access. Contact them if this is a mistake.
        </p>
        <Link
          href="/staff/dashboard"
          className="mt-6 rounded-xl bg-white/10 border border-white/15 px-6 py-3 text-sm font-medium text-white"
        >
          Back to dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-slate-950 text-white pb-[calc(7rem+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-slate-950/90 backdrop-blur-xl px-4 py-3 flex items-center gap-3">
        <Link
          href="/staff/dashboard"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 border border-white/10"
          aria-label="Back"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className={`font-semibold truncate ${simpleMode ? "text-xl" : "text-lg"}`}>
            {simpleMode ? "Quick sale" : "Staff POS"}
          </h1>
          <p className="text-xs text-white/50 truncate flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="inline-flex items-center gap-1">
              {isOnline ? (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden />
                  <span>Online</span>
                </>
              ) : (
                <>
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-400" aria-hidden />
                  <span>Offline</span>
                </>
              )}
            </span>
            {pendingOfflineSales > 0 ? (
              <span className="text-amber-200/90">
                {pendingOfflineSales} sale{pendingOfflineSales === 1 ? "" : "s"} pending sync
              </span>
            ) : null}
          </p>
        </div>
        <div
          className={`relative flex items-center justify-center rounded-xl bg-emerald-500/20 border border-emerald-400/30 ${simpleMode ? "h-12 w-12" : "h-10 w-10"}`}
        >
          <ShoppingCart
            className={`text-emerald-300 ${simpleMode ? "h-6 w-6" : "h-5 w-5"}`}
          />
          {cart.length > 0 ? (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-bold text-slate-950">
              {cart.length}
            </span>
          ) : null}
        </div>
      </header>

      {!isOnline ? (
        <div className="mx-4 mt-3 rounded-xl border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-sm text-amber-100 flex items-start gap-2">
          <WifiOff className="h-4 w-4 shrink-0 mt-0.5" aria-hidden />
          <span>
            Offline mode — using cached products. Sales are saved on this device and sent when you are back
            online.
          </span>
        </div>
      ) : null}

      {offlineQueuedMsg ? (
        <div className="mx-4 mt-3 rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-100">
          {offlineQueuedMsg}
        </div>
      ) : null}

      <div className="px-4 pt-3 space-y-3">
        <input
          type="search"
          enterKeyHint="search"
          inputMode="search"
          autoComplete="off"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={simpleMode ? "Search or scan barcode…" : "Search products…"}
          className={`w-full rounded-xl bg-white/10 border border-white/15 px-4 text-[15px] placeholder:text-white/40 outline-none focus:ring-2 focus:ring-emerald-500/50 ${
            simpleMode ? "py-4 min-h-[52px]" : "py-3"
          }`}
        />

        {error ? (
          <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-3 py-2 text-sm text-rose-100">
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="space-y-2 animate-pulse">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-16 rounded-xl bg-white/5" />
            ))}
          </div>
        ) : (
          <ul className="space-y-2">
            {products.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => handleProductTap(p)}
                  className={`w-full text-left rounded-2xl border border-white/10 bg-white/[0.06] active:scale-[0.99] transition hover:bg-white/[0.09] ${
                    simpleMode ? "px-4 py-4 min-h-[56px]" : "px-4 py-3"
                  }`}
                >
                  <div className="flex justify-between gap-2">
                    <span
                      className={`font-medium text-white line-clamp-2 ${simpleMode ? "text-base" : "text-sm"}`}
                    >
                      {p.displayName}
                    </span>
                    <span
                      className={`font-semibold text-emerald-300 shrink-0 tabular-nums ${
                        simpleMode ? "text-base" : "text-sm"
                      }`}
                    >
                      {money(p.salePrice)}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-white/45">
                    <span>
                      {p.type === "accessory" ? "Accessory" : p.type === "used_phone" ? "Used" : "Device"} · Stock{" "}
                      {p.stockQuantity}
                    </span>
                    {canViewCost && p.purchasePrice != null ? (
                      <span className="text-amber-200/90">Cost {money(p.purchasePrice)}</span>
                    ) : null}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}

        {!loading && products.length === 0 && !error ? (
          <p className="text-center text-sm text-white/40 py-8">No products match your search.</p>
        ) : null}
      </div>

      {/* Cart sheet */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-white/10 bg-slate-900/95 backdrop-blur-xl px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-8px_32px_rgba(0,0,0,0.45)]">
        <div className="max-w-lg mx-auto space-y-3">
          {cart.length === 0 ? (
            <p className="text-center text-xs text-white/45 py-2">Tap a product to add to cart</p>
          ) : (
            <>
              {!simpleMode ? (
                <div className="flex gap-2 text-xs">
                  <input
                    value={walkInName}
                    onChange={(e) => setWalkInName(e.target.value)}
                    placeholder="Customer name"
                    className="flex-1 rounded-lg bg-white/10 border border-white/15 px-2 py-1.5"
                  />
                  <input
                    value={walkInPhone}
                    onChange={(e) => setWalkInPhone(e.target.value)}
                    placeholder="Phone"
                    inputMode="tel"
                    className="w-[40%] rounded-lg bg-white/10 border border-white/15 px-2 py-1.5"
                  />
                </div>
              ) : (
                <details className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs text-white/60">
                  <summary className="cursor-pointer font-medium text-white/75">Customer (optional)</summary>
                  <div className="mt-2 flex flex-col gap-2">
                    <input
                      value={walkInName}
                      onChange={(e) => setWalkInName(e.target.value)}
                      placeholder="Name"
                      className="rounded-lg bg-white/10 border border-white/15 px-2 py-2 text-sm"
                    />
                    <input
                      value={walkInPhone}
                      onChange={(e) => setWalkInPhone(e.target.value)}
                      placeholder="Phone"
                      inputMode="tel"
                      className="rounded-lg bg-white/10 border border-white/15 px-2 py-2 text-sm"
                    />
                  </div>
                </details>
              )}
              <ul className="max-h-32 overflow-y-auto space-y-2 text-sm">
                {cart.map((line) => (
                  <li
                    key={line.key}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-2 py-1.5"
                  >
                    <span className="truncate text-white/90">{line.name}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      {line.kind === "accessory" ? (
                        <span className="flex items-center gap-1">
                          <button
                            type="button"
                            className="h-7 w-7 flex items-center justify-center rounded-md bg-white/10"
                            onClick={() =>
                              setAccessoryQty(
                                line.key,
                                (line as CartLineAccessory).quantity - 1
                              )
                            }
                            aria-label="Decrease"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-6 text-center tabular-nums">
                            {(line as CartLineAccessory).quantity}
                          </span>
                          <button
                            type="button"
                            className="h-7 w-7 flex items-center justify-center rounded-md bg-white/10"
                            onClick={() =>
                              setAccessoryQty(
                                line.key,
                                (line as CartLineAccessory).quantity + 1
                              )
                            }
                            aria-label="Increase"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </span>
                      ) : null}
                      {!simpleMode && (line.kind === "phone" || line.kind === "used") ? (
                        <input
                          type="text"
                          inputMode="decimal"
                          aria-label="Unit price"
                          value={line.unitPrice === 0 ? "" : String(line.unitPrice)}
                          onChange={(e) => setLineUnitPrice(line.key, e.target.value)}
                          className="w-[4.5rem] rounded-md bg-white/10 border border-white/15 px-1 py-1 text-right text-xs text-white tabular-nums"
                        />
                      ) : null}
                      <span className="tabular-nums text-emerald-300 w-20 text-right">
                        {money(
                          line.kind === "accessory"
                            ? (line as CartLineAccessory).quantity * (line as CartLineAccessory).unitPrice
                            : line.unitPrice
                        )}
                      </span>
                      <button
                        type="button"
                        className="h-8 w-8 flex items-center justify-center rounded-md text-rose-300 hover:bg-rose-500/20"
                        onClick={() => removeLine(line.key)}
                        aria-label="Remove"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              {simpleMode ? (
                <div className="space-y-2 border-t border-white/10 pt-3 text-sm">
                  <div className="flex justify-between text-white/70">
                    <span>Subtotal</span>
                    <span className="tabular-nums text-white">{money(cartTotal)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-white/70 shrink-0" htmlFor="staff-pos-discount">
                      Discount
                    </label>
                    <input
                      id="staff-pos-discount"
                      type="text"
                      inputMode="decimal"
                      value={discountInput}
                      onChange={(e) => setDiscountInput(e.target.value)}
                      placeholder="0"
                      disabled={!canGiveDiscount}
                      className="w-28 rounded-lg bg-white/10 border border-white/15 px-2 py-2 text-right tabular-nums text-white disabled:opacity-45"
                    />
                  </div>
                  {canGiveDiscount && maxDiscPct < 100 ? (
                    <p className="text-[11px] text-white/45">
                      Max discount {maxDiscPct}% (up to {money(maxDiscountAmountForSubtotal(cartTotal, maxDiscPct))}{" "}
                      on this sale)
                    </p>
                  ) : null}
                  {!canGiveDiscount ? (
                    <p className="text-[11px] text-white/45">Discounts are turned off for your account.</p>
                  ) : null}
                  {approvalOfflineBlock ? (
                    <p className="text-[11px] text-rose-200/90">
                      Connect to the internet to request approval or complete this sale.
                    </p>
                  ) : null}
                  {needsDiscountApproval ? (
                    <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-2 space-y-2">
                      {discountApprovalRequestId != null ? (
                        <p className="text-[11px] text-emerald-200/90">
                          Discount approved — you can complete the sale.
                        </p>
                      ) : discountApprovalPendingId != null ? (
                        <p className="text-[11px] text-amber-100">Waiting for admin approval…</p>
                      ) : (
                        <>
                          <p className="text-[11px] text-amber-100/90">
                            Admin must approve this discount before checkout.
                          </p>
                          <button
                            type="button"
                            onClick={() => void requestDiscountApproval()}
                            className="w-full rounded-lg bg-amber-500/25 border border-amber-400/40 py-2 text-xs font-semibold text-amber-50"
                          >
                            Request discount approval
                          </button>
                        </>
                      )}
                    </div>
                  ) : null}
                  {approvalBanner &&
                  discountApprovalPendingId == null &&
                  priceApprovalPendingId == null ? (
                    <p className="text-[11px] text-rose-200/90">{approvalBanner}</p>
                  ) : null}
                  <div className="flex justify-between text-white/70">
                    <span>Pay with</span>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as "Cash" | "Bank")}
                      className="rounded-lg bg-white/10 border border-white/15 px-2 py-1.5 text-white text-sm"
                    >
                      <option value="Cash">Cash</option>
                      <option value="Bank">Bank</option>
                    </select>
                  </div>
                  <div className="flex justify-between items-baseline pt-1">
                    <span className="text-base font-semibold text-white">Total</span>
                    <span className="text-2xl font-bold text-white tabular-nums">{money(payableTotal)}</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 border-t border-white/10 pt-2 text-sm">
                  <div className="flex justify-between text-white/70">
                    <span>Subtotal</span>
                    <span className="tabular-nums text-white">{money(cartTotal)}</span>
                  </div>
                  {canGiveDiscount ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-white/70 shrink-0" htmlFor="staff-pos-discount-full">
                          Discount
                        </label>
                        <input
                          id="staff-pos-discount-full"
                          type="text"
                          inputMode="decimal"
                          value={discountInput}
                          onChange={(e) => setDiscountInput(e.target.value)}
                          placeholder="0"
                          className="w-28 rounded-lg bg-white/10 border border-white/15 px-2 py-2 text-right tabular-nums text-white"
                        />
                      </div>
                      {maxDiscPct < 100 ? (
                        <p className="text-[11px] text-white/45">
                          Max {maxDiscPct}% (up to{" "}
                          {money(maxDiscountAmountForSubtotal(cartTotal, maxDiscPct))})
                        </p>
                      ) : null}
                    </>
                  ) : null}
                  {approvalOfflineBlock ? (
                    <p className="text-[11px] text-rose-200/90">
                      Connect to the internet to request approval or complete this sale.
                    </p>
                  ) : null}
                  {needsDiscountApproval ? (
                    <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-2 space-y-2">
                      {discountApprovalRequestId != null ? (
                        <p className="text-[11px] text-emerald-200/90">
                          Discount approved — you can checkout.
                        </p>
                      ) : discountApprovalPendingId != null ? (
                        <p className="text-[11px] text-amber-100">Waiting for admin approval…</p>
                      ) : (
                        <>
                          <p className="text-[11px] text-amber-100/90">
                            Admin must approve this discount before checkout.
                          </p>
                          <button
                            type="button"
                            onClick={() => void requestDiscountApproval()}
                            className="w-full rounded-lg bg-amber-500/25 border border-amber-400/40 py-2 text-xs font-semibold text-amber-50"
                          >
                            Request discount approval
                          </button>
                        </>
                      )}
                    </div>
                  ) : null}
                  {approvalSettings?.requirePriceEditApproval ? (
                    <div className="rounded-lg border border-sky-400/25 bg-sky-500/10 px-2 py-2 space-y-2">
                      {!needsPriceApproval ? (
                        <p className="text-[11px] text-sky-100/70">Line prices match catalog.</p>
                      ) : priceEditApprovalRequestId != null ? (
                        <p className="text-[11px] text-emerald-200/90">Price change approved.</p>
                      ) : priceApprovalPendingId != null ? (
                        <p className="text-[11px] text-sky-100">Waiting for admin approval for prices…</p>
                      ) : (
                        <>
                          <p className="text-[11px] text-sky-100/90">
                            List {money(listLineTotal)} → your subtotal {money(cartTotal)}. Approval required.
                          </p>
                          <button
                            type="button"
                            onClick={() => void requestPriceApproval()}
                            className="w-full rounded-lg bg-sky-500/25 border border-sky-400/40 py-2 text-xs font-semibold text-sky-50"
                          >
                            Request price approval
                          </button>
                        </>
                      )}
                    </div>
                  ) : null}
                  {approvalBanner &&
                  discountApprovalPendingId == null &&
                  priceApprovalPendingId == null ? (
                    <p className="text-[11px] text-rose-200/90">{approvalBanner}</p>
                  ) : null}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-sm text-white/60">Total</span>
                    <span className="text-lg font-bold text-white tabular-nums">{money(payableTotal)}</span>
                  </div>
                </div>
              )}
              <button
                type="button"
                disabled={checkoutLoading || checkoutBlocked}
                onClick={() => void checkout()}
                className={`w-full rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 font-semibold text-white shadow-lg disabled:opacity-50 active:scale-[0.99] transition ${
                  simpleMode ? "py-4 text-lg min-h-[56px]" : "py-3.5 text-[15px]"
                }`}
              >
                {checkoutLoading ? "Processing…" : simpleMode ? "Complete sale" : "Checkout (cash)"}
              </button>
            </>
          )}
        </div>
      </div>

      {!simpleMode && imeiModal ? (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal
        >
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-slate-900 p-4 shadow-2xl max-h-[70vh] flex flex-col">
            <h2 className="text-base font-semibold text-white mb-1">Select IMEI</h2>
            <p className="text-xs text-white/50 mb-3 line-clamp-2">{imeiModal.product.displayName}</p>
            {imeiModal.loading ? (
              <p className="text-sm text-white/50 py-6 text-center">Loading units…</p>
            ) : imeiModal.imeis.length === 0 ? (
              <p className="text-sm text-rose-200/90 py-4">No serials in stock for this model.</p>
            ) : (
              <ul className="overflow-y-auto space-y-1 flex-1">
                {imeiModal.imeis.map((row) => (
                  <li key={row.id}>
                    <button
                      type="button"
                      className="w-full text-left rounded-lg px-3 py-2.5 text-sm bg-white/5 hover:bg-white/10 border border-white/10"
                      onClick={() => row.imei && addPhoneWithImei(imeiModal.product, row.imei)}
                    >
                      {row.imei}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              className="mt-3 w-full rounded-xl border border-white/20 py-2.5 text-sm text-white/80"
              onClick={() => setImeiModal(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {!simpleMode && offlineImeiProduct ? (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal
        >
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-slate-900 p-4 shadow-2xl">
            <h2 className="text-base font-semibold text-white mb-1">Enter IMEI (offline)</h2>
            <p className="text-xs text-white/50 mb-3 line-clamp-2">{offlineImeiProduct.displayName}</p>
            <p className="text-xs text-amber-200/80 mb-2">
              Type the 15-digit IMEI from the box or device. It will be verified when the sale syncs.
            </p>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={offlineImeiInput}
              onChange={(e) => setOfflineImeiInput(e.target.value.replace(/\D/g, "").slice(0, 15))}
              placeholder="15 digits"
              className="w-full rounded-xl bg-white/10 border border-white/15 px-3 py-3 text-white font-mono text-base tracking-wider"
            />
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                className="flex-1 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 py-3 text-sm font-semibold text-white"
                onClick={() => {
                  const d = offlineImeiInput.replace(/\D/g, "");
                  if (d.length !== 15) {
                    setError("IMEI must be exactly 15 digits.");
                    return;
                  }
                  addPhoneWithImei(offlineImeiProduct, d);
                  setOfflineImeiProduct(null);
                  setOfflineImeiInput("");
                  setError(null);
                }}
              >
                Add to cart
              </button>
              <button
                type="button"
                className="rounded-xl border border-white/20 px-4 py-3 text-sm text-white/80"
                onClick={() => {
                  setOfflineImeiProduct(null);
                  setOfflineImeiInput("");
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
