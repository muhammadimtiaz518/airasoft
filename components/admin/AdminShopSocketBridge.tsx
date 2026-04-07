"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { io, type Socket } from "socket.io-client";
import { ADMIN_SHOP_REALTIME_EVENT } from "@/lib/staff-shop-realtime";

type MePayload = {
  id?: number;
  currentShopId?: number | null;
  role?: string;
} | null;

/**
 * Socket.IO for shop admins: forwards `update-dashboard` (incl. APPROVAL) for live queues.
 */
export function AdminShopSocketBridge() {
  const pathname = usePathname() ?? "";
  const isAuthPage = pathname === "/login" || pathname === "/activate" || pathname === "/admin/login";
  const socketRef = useRef<Socket | null>(null);
  const shopIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (isAuthPage) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      shopIdRef.current = null;
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const r = await fetch("/api/auth/me", { credentials: "include", cache: "no-store" });
        if (!r.ok || cancelled) return;
        const me = (await r.json()) as MePayload;
        if (me?.role === "STAFF") return;
        const shopId = me?.currentShopId;
        if (shopId == null || shopId <= 0) return;

        shopIdRef.current = shopId;

        const baseUrl =
          typeof process.env.NEXT_PUBLIC_SOCKET_URL === "string" &&
          process.env.NEXT_PUBLIC_SOCKET_URL.length > 0
            ? process.env.NEXT_PUBLIC_SOCKET_URL.replace(/\/$/, "")
            : typeof window !== "undefined"
              ? window.location.origin
              : "";

        if (!baseUrl) return;

        socketRef.current?.disconnect();
        const socket = io(baseUrl, {
          path: "/socket.io",
          transports: ["websocket", "polling"],
          reconnectionAttempts: 8,
          reconnectionDelay: 800,
          reconnectionDelayMax: 8000,
          autoConnect: true,
        });
        socketRef.current = socket;

        const join = () => {
          const sid = shopIdRef.current;
          if (sid != null && sid > 0) socket.emit("join-shop", sid);
        };

        socket.on("connect", join);
        socket.on("update-dashboard", (data: unknown) => {
          window.dispatchEvent(new CustomEvent(ADMIN_SHOP_REALTIME_EVENT, { detail: data }));
        });
      } catch {
        /* no-op */
      }
    })();

    return () => {
      cancelled = true;
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [isAuthPage]);

  return null;
}
