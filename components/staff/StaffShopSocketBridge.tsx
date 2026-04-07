"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { io, type Socket } from "socket.io-client";
import {
  APPROVAL_RESULT_WINDOW_EVENT,
  SOCKET_IO_APPROVAL_RESULT,
  SOCKET_IO_STAFF_PERMISSION_UPDATE,
  STAFF_POS_PERMISSIONS_SOCKET_EVENT,
  STAFF_SHOP_REALTIME_EVENT,
} from "@/lib/staff-shop-realtime";
import { parseStaffPermissionsFromApiJson } from "@/lib/staff-me-permissions-response";

type MePayload = {
  id?: number;
  currentShopId?: number | null;
} | null;

/**
 * Maintains a Socket.IO connection for the current shop and forwards
 * `update-dashboard` (PERMISSION | TASK | AUDIT | NOTIFICATION) → window event for live UI refresh.
 * Falls back silently if the server has no Socket.IO (connection errors → polling only).
 */
export function StaffShopSocketBridge() {
  const pathname = usePathname() ?? "";
  const isAuthPage = pathname === "/login" || pathname === "/activate";
  const socketRef = useRef<Socket | null>(null);
  const shopIdRef = useRef<number | null>(null);

  /** Reconnect only when leaving auth pages — not on every in-app route change */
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
          const uid = me?.id;
          if (typeof uid === "number" && uid > 0) socket.emit("join-staff", uid);
        };

        socket.on("connect", join);
        socket.on("update-dashboard", (data: unknown) => {
          window.dispatchEvent(new CustomEvent(STAFF_SHOP_REALTIME_EVENT, { detail: data }));
        });
        socket.on(SOCKET_IO_STAFF_PERMISSION_UPDATE, (data: unknown) => {
          if (
            data &&
            typeof data === "object" &&
            !Array.isArray(data) &&
            (data as { refetch?: unknown }).refetch === true
          ) {
            window.dispatchEvent(
              new CustomEvent(STAFF_POS_PERMISSIONS_SOCKET_EVENT, { detail: { refetch: true } })
            );
            return;
          }
          const parsed = parseStaffPermissionsFromApiJson(data);
          if (parsed) {
            window.dispatchEvent(
              new CustomEvent(STAFF_POS_PERMISSIONS_SOCKET_EVENT, { detail: { permissions: parsed } })
            );
          }
        });
        socket.on(SOCKET_IO_APPROVAL_RESULT, (data: unknown) => {
          if (
            data &&
            typeof data === "object" &&
            typeof (data as { requestId?: unknown }).requestId === "number" &&
            typeof (data as { status?: unknown }).status === "string" &&
            typeof (data as { type?: unknown }).type === "string"
          ) {
            window.dispatchEvent(new CustomEvent(APPROVAL_RESULT_WINDOW_EVENT, { detail: data }));
          }
        });
      } catch {
        // Fallback: existing polling / manual refresh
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
