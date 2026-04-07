"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { StaffFeaturePermissions } from "@/lib/staff-feature-permissions-shared";
import type { StaffUiPermissions } from "@/lib/staff-ui-permissions-shared";
import { usePathname, useRouter } from "next/navigation";
import { STAFF_SHOP_REALTIME_EVENT } from "@/lib/staff-shop-realtime";

type MePayload = {
  permissions?: StaffFeaturePermissions | null;
  permissionsVersion?: number;
  role?: string;
} | null;

type Ctx = {
  permissions: StaffFeaturePermissions | null;
  /** Shop-level staff app toggles (canSell, history, cost, …). Same source as GET /api/staff/permissions. */
  staffUiPermissions: StaffUiPermissions | null;
  /** JWT / DB role (e.g. STAFF, CASHIER, MANAGER). */
  role: string | null;
  loading: boolean;
  refresh: () => Promise<void>;
};

const StaffFeaturePermissionsContext = createContext<Ctx | null>(null);

const AUTH_PATH_PREFIXES = ["/login", "/register", "/activate", "/admin/login"] as const;

export function StaffFeaturePermissionsProvider({ children }: { children: ReactNode }) {
  const [permissions, setPermissions] = useState<StaffFeaturePermissions | null>(null);
  const [staffUiPermissions, setStaffUiPermissions] = useState<StaffUiPermissions | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [revokedMessage, setRevokedMessage] = useState<string | null>(null);
  const [isAuthed, setIsAuthed] = useState(false);
  const router = useRouter();
  const pathname = usePathname() ?? "";

  const refresh = useCallback(async () => {
    try {
      const meRes = await fetch("/api/auth/me", { credentials: "include", cache: "no-store" });
      const raw = meRes.ok ? await meRes.json().catch(() => null) : null;
      const data =
        raw !== null &&
        typeof raw === "object" &&
        !Array.isArray(raw) &&
        "id" in raw &&
        typeof (raw as { id: unknown }).id === "number"
          ? (raw as MePayload)
          : null;
      if (!data) {
        setIsAuthed(false);
        setPermissions(null);
        setStaffUiPermissions(null);
        setRole(null);
        return;
      }
      setIsAuthed(true);
      setPermissions(data.permissions ?? null);
      setRole(typeof data.role === "string" ? data.role : null);

      const uiRes = await fetch("/api/staff/permissions", { credentials: "include", cache: "no-store" });
      if (uiRes.ok) {
        const u = (await uiRes.json().catch(() => null)) as StaffUiPermissions | null;
        if (u && typeof u === "object" && typeof u.canSell === "boolean") {
          setStaffUiPermissions(u);
        } else {
          setStaffUiPermissions(null);
        }
      } else {
        setStaffUiPermissions(null);
      }
    } catch {
      setIsAuthed(false);
      setPermissions(null);
      setStaffUiPermissions(null);
      setRole(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Real-time: receive admin updates instantly (no refresh / no polling).
  useEffect(() => {
    if (!isAuthed) return;
    const es = new EventSource("/api/staff-permissions/stream");

    const onUpdated = (e: MessageEvent) => {
      try {
        const payload = JSON.parse(String(e.data)) as {
          staffId: number;
          permissions: StaffFeaturePermissions;
          permissionsVersion?: number;
        };
        if (!payload?.permissions) return;
        setPermissions(payload.permissions);
        setRevokedMessage(null);
        setLoading(false);
      } catch {
        // ignore malformed frames
      }
    };

    es.addEventListener("permissions-updated", onUpdated as EventListener);
    es.onerror = () => {
      // Connection issues can happen; fallback to a normal refresh for correctness.
      refresh();
    };

    return () => {
      es.close();
    };
  }, [isAuthed, refresh]);

  // Socket.IO: shop-wide permission / feature changes (custom server only).
  useEffect(() => {
    if (!isAuthed) return;
    const onRealtime = (e: Event) => {
      const ce = e as CustomEvent<{ type?: string }>;
      const t = ce.detail?.type;
      if (t === "PERMISSION") {
        void refresh();
      }
    };
    window.addEventListener(STAFF_SHOP_REALTIME_EVENT, onRealtime as EventListener);
    return () => window.removeEventListener(STAFF_SHOP_REALTIME_EVENT, onRealtime as EventListener);
  }, [isAuthed, refresh]);

  // Critical permission removed: force block (never redirect from public auth pages — avoids loops).
  useEffect(() => {
    if (loading) return;
    if (AUTH_PATH_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
      return;
    }
    if (permissions && permissions.pos === false) {
      setRevokedMessage("Access revoked by admin");
      const t = window.setTimeout(() => {
        router.replace("/login");
      }, 900);
      return () => window.clearTimeout(t);
    }
  }, [permissions, loading, router, pathname]);

  const value = useMemo(
    () => ({ permissions, staffUiPermissions, role, loading, refresh }),
    [permissions, staffUiPermissions, role, loading, refresh]
  );

  return (
    <StaffFeaturePermissionsContext.Provider value={value}>
      {revokedMessage && (
        <div className="fixed inset-0 z-[999] bg-black/50 flex items-center justify-center px-4">
          <div className="rounded-2xl bg-white border border-slate-200 shadow-lg p-5 max-w-sm w-full text-center">
            <p className="text-sm font-semibold text-slate-900">{revokedMessage}</p>
            <p className="mt-2 text-xs text-slate-500">Redirecting…</p>
          </div>
        </div>
      )}
      {children}
    </StaffFeaturePermissionsContext.Provider>
  );
}

export function useStaffFeaturePermissions(): Ctx {
  const ctx = useContext(StaffFeaturePermissionsContext);
  if (!ctx) {
    return {
      permissions: null,
      staffUiPermissions: null,
      role: null,
      loading: true,
      refresh: async () => {},
    };
  }
  return ctx;
}
