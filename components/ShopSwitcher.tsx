"use client";

import React, { useState, useEffect, useRef } from "react";

type Shop = { id: number; name: string; address?: string | null; city?: string | null };

const ALL_SHOPS_ID = 0;

export function ShopSwitcher() {
  const [shops, setShops] = useState<Shop[]>([]);
  const [currentShopId, setCurrentShopId] = useState<number | null>(null);
  const [showAllShops, setShowAllShops] = useState(false);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/shops", { credentials: "include" }).then((r) => (r.ok ? r.json() : [])),
      fetch("/api/auth/me", { credentials: "include" }).then((r) => (r.ok ? r.json() : null)),
    ]).then(([data, me]) => {
      const list = Array.isArray(data) ? data : [];
      setShops(list);
      const effective = me?.currentShopId ?? me?.shopId ?? list[0]?.id;
      if (effective) setCurrentShopId(effective);
    }).catch(() => setShops([]));
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const handleSwitch = async (shopId: number) => {
    const isAll = shopId === ALL_SHOPS_ID;
    if (isAll) {
      setShowAllShops(true);
      setCurrentShopId(ALL_SHOPS_ID);
      setOpen(false);
      document.cookie = `scope=combined; path=/; max-age=${60 * 60 * 24 * 30}`;
      window.location.reload();
      return;
    }
    if (shopId === currentShopId && !showAllShops) {
      setOpen(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/shops/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ shopId }),
      });
      if (res.ok) {
        setCurrentShopId(shopId);
        setShowAllShops(false);
        setOpen(false);
        document.cookie = "scope=; path=/; max-age=0";
        window.location.reload();
      }
    } finally {
      setLoading(false);
    }
  };

  if (shops.length <= 1) return null;

  const currentShop =
    showAllShops || currentShopId === ALL_SHOPS_ID
      ? { id: ALL_SHOPS_ID, name: "All Shops" }
      : shops.find((s) => s.id === currentShopId) ?? shops[0];

  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        disabled={loading}
        className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 min-w-[140px]"
      >
        <span className="truncate">{currentShop?.name ?? "Select Shop"}</span>
        <svg className="w-4 h-4 shrink-0 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
        <div className="absolute right-0 mt-1 w-56 rounded-lg border border-slate-200 bg-white shadow-lg z-50 py-1 max-h-60 overflow-y-auto">
          {shops.length > 1 && (
            <button
              type="button"
              onClick={() => handleSwitch(ALL_SHOPS_ID)}
              className={`w-full px-4 py-2 text-left text-sm hover:bg-slate-50 ${
                showAllShops ? "bg-slate-100 font-medium text-slate-900" : "text-slate-700"
              }`}
            >
              All Shops
            </button>
          )}
          {shops.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => handleSwitch(s.id)}
              className={`w-full px-4 py-2 text-left text-sm hover:bg-slate-50 ${
                s.id === currentShopId ? "bg-slate-100 font-medium text-slate-900" : "text-slate-700"
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
