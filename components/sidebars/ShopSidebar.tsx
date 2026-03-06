"use client";

import { useState, useEffect } from "react";
import { SidebarNav } from "./SidebarNav";
import { SHOP_MENU_ITEMS } from "./menu-constants";

export function ShopSidebar() {
  const [enabledFeatures, setEnabledFeatures] = useState<Set<string> | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/features", { credentials: "include" })
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (cancelled || !data?.enabled) return;
        setEnabledFeatures(new Set(Array.isArray(data.enabled) ? data.enabled : []));
      })
      .catch(() => setEnabledFeatures(new Set()));
    return () => { cancelled = true; };
  }, []);

  return (
    <SidebarNav
      items={SHOP_MENU_ITEMS}
      homeHref="/dashboard"
      homeLabel="Airasoft"
      enabledFeatures={enabledFeatures}
    />
  );
}
