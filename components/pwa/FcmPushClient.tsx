"use client";

import { useEffect, useRef } from "react";
import { initializeApp, getApps, getApp } from "firebase/app";
import { getMessaging, getToken, isSupported } from "firebase/messaging";
import { getFirebaseWebConfig, getFirebaseVapidKey } from "@/lib/firebase-client-config";

/**
 * Registers FCM web token for the logged-in user (after notification permission).
 * Runs on staff mobile / PWA; no-op if Firebase env is incomplete.
 */
export function FcmPushClient() {
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    const cfg = getFirebaseWebConfig();
    const vapidKey = getFirebaseVapidKey();
    if (!cfg || !vapidKey) return;

    let cancelled = false;

    (async () => {
      try {
        const supported = await isSupported();
        if (!supported || cancelled) return;

        const me = await fetch("/api/auth/me", { credentials: "include" }).then((r) =>
          r.ok ? r.json() : null
        );
        if (!me?.id || me.role === "SUPER_ADMIN") return;

        if (typeof Notification === "undefined") return;
        const perm = await Notification.requestPermission();
        if (perm !== "granted" || cancelled) return;

        const app = getApps().length ? getApp() : initializeApp(cfg);
        const messaging = getMessaging(app);

        const reg = await navigator.serviceWorker.ready;
        const token = await getToken(messaging, {
          vapidKey,
          serviceWorkerRegistration: reg,
        });
        if (!token || cancelled) return;

        await fetch("/api/push/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ token }),
        });
        done.current = true;
      } catch {
        // ignore — push is optional
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
