"use client";

import { useEffect } from "react";
import { flushOfflineSyncQueue } from "@/lib/offline-sync";
import { AutoReconnectClient } from "@/components/pwa/AutoReconnectClient";

/**
 * Registers the service worker in production and flushes the offline sync queue when the device is online.
 */
export function PwaRootClient() {
  useEffect(() => {
    const onOnline = () => {
      flushOfflineSyncQueue().catch(() => {});
    };
    window.addEventListener("online", onOnline);
    if (typeof navigator !== "undefined" && navigator.onLine) {
      onOnline();
    }

    if (!("serviceWorker" in navigator)) {
      return () => window.removeEventListener("online", onOnline);
    }

    let cancelled = false;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((reg) => {
        if (cancelled) return;
        reg.update().catch(() => {});
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      window.removeEventListener("online", onOnline);
    };
  }, []);

  return <AutoReconnectClient />;
}
