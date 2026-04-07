"use client";

import { useEffect, useCallback, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

const DEFAULT_MINUTES = 30;

const PUBLIC_AUTH_PATHS = ["/login", "/register", "/activate", "/admin/login"] as const;

function isPublicAuthPath(path: string): boolean {
  return PUBLIC_AUTH_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
}

/**
 * Auto-logout after inactivity. Uses settings autoLogoutMinutes (default 30).
 */
export default function SessionTimeout() {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const minutesRef = useRef(DEFAULT_MINUTES);

  const resetTimer = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    const ms = minutesRef.current * 60 * 1000;
    timeoutRef.current = setTimeout(() => {
      fetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(() => {});
      router.push("/login");
      router.refresh();
    }, ms);
  }, [router]);

  useEffect(() => {
    if (isPublicAuthPath(pathname)) {
      minutesRef.current = DEFAULT_MINUTES;
    } else {
      type SettingsRes = { security?: { autoLogoutMinutes?: number } } | null;
      void fetch("/api/settings", { credentials: "include" })
        .then((r) => (r.ok ? r.json() : Promise.resolve(null)))
        .then((s: SettingsRes) => {
          const mins = Number(s?.security?.autoLogoutMinutes ?? DEFAULT_MINUTES);
          minutesRef.current = Math.max(1, Math.min(120, mins));
        })
        .catch(() => {});
    }

    const events = ["mousedown", "keydown", "scroll", "touchstart"];
    events.forEach((e) => window.addEventListener(e, resetTimer));
    resetTimer();

    return () => {
      events.forEach((e) => window.removeEventListener(e, resetTimer));
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [resetTimer, pathname]);

  return null;
}
