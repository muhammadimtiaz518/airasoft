"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

export type StaffBrandingValue = {
  brandThemeColor: string;
  staffAppName: string;
  shopName: string;
  shopLogo: string | null;
  headerTitle: string;
  loaded: boolean;
};

const defaultValue: StaffBrandingValue = {
  brandThemeColor: "#14b8a6",
  staffAppName: "",
  shopName: "",
  shopLogo: null,
  headerTitle: "Airasoft",
  loaded: false,
};

const StaffBrandingContext = createContext<StaffBrandingValue>(defaultValue);

export function useStaffBranding(): StaffBrandingValue {
  return useContext(StaffBrandingContext);
}

function mixTowardWhite(hex: string, amount: number): string {
  const h = hex.replace(/^#/, "");
  if (h.length !== 6) return hex;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return hex;
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  return `#${mix(r).toString(16).padStart(2, "0")}${mix(g).toString(16).padStart(2, "0")}${mix(b).toString(16).padStart(2, "0")}`;
}

export function StaffBrandingProvider({ children }: { children: React.ReactNode }) {
  const [value, setValue] = useState<StaffBrandingValue>(defaultValue);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch("/api/staff/shop-branding", { credentials: "include", cache: "no-store" });
        if (!r.ok) throw new Error("branding");
        const j = (await r.json()) as Record<string, unknown>;
        if (cancelled) return;
        const brandThemeColor = typeof j.brandThemeColor === "string" ? j.brandThemeColor : defaultValue.brandThemeColor;
        const staffAppName = typeof j.staffAppName === "string" ? j.staffAppName : "";
        const shopName = typeof j.shopName === "string" ? j.shopName : "";
        const shopLogo = typeof j.shopLogo === "string" ? j.shopLogo : null;
        const headerTitle = typeof j.headerTitle === "string" && j.headerTitle.trim() ? j.headerTitle.trim() : defaultValue.headerTitle;
        setValue({
          brandThemeColor,
          staffAppName,
          shopName,
          shopLogo,
          headerTitle,
          loaded: true,
        });
        const root = document.documentElement;
        root.style.setProperty("--staff-brand", brandThemeColor);
        root.style.setProperty("--staff-brand-soft", mixTowardWhite(brandThemeColor, 0.35));
        root.style.setProperty("--staff-brand-glow", `${brandThemeColor}66`);
      } catch {
        if (!cancelled) {
          setValue((prev) => ({ ...prev, loaded: true }));
          document.documentElement.style.setProperty("--staff-brand", defaultValue.brandThemeColor);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const ctx = useMemo(() => value, [value]);

  return <StaffBrandingContext.Provider value={ctx}>{children}</StaffBrandingContext.Provider>;
}
