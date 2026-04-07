"use client";

import { useState, useEffect } from "react";
import { SidebarNav } from "./SidebarNav";
import { STAFF_MENU_ITEMS } from "./menu-constants";

export function StaffSidebar({ navExpanded = false }: { navExpanded?: boolean }) {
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
      items={STAFF_MENU_ITEMS}
      homeHref="/pos"
      homeLabel="Airasoft"
      enabledFeatures={enabledFeatures}
      expanded={navExpanded}
    />
  );
}
