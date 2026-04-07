"use client";

import { useState, useEffect } from "react";

/** Tailwind `md` breakpoint: viewport width &lt; 768px (mobile layout). */
const MOBILE_MAX_PX = 768;

function detectMobile(): boolean {
  if (typeof window === "undefined") return false;
  return window.innerWidth < MOBILE_MAX_PX;
}

export function useIsMobile() {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(detectMobile());
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  return isMobile;
}
