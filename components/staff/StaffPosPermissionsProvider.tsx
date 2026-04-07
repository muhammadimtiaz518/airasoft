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
import type { StaffPosPermissions } from "@/lib/staff-pos-permissions-shared";
import { flushOfflinePosSalesQueue, countPendingOfflinePosSales } from "@/lib/offline-pos-queue";
import {
  STAFF_POS_PERMISSIONS_SOCKET_EVENT,
  STAFF_SHOP_REALTIME_EVENT,
  type StaffPosPermissionsSocketDetail,
} from "@/lib/staff-shop-realtime";
import { parseStaffPermissionsFromApiJson } from "@/lib/staff-me-permissions-response";

const CACHE_KEY = "airasoft_staff_me_pos_perms_v1";

type Ctx = {
  permissions: StaffPosPermissions | null;
  loading: boolean;
  /** Last known online permissions (for offline UI gating). */
  cachedPermissions: StaffPosPermissions | null;
  refresh: () => Promise<void>;
  isOnline: boolean;
  pendingOfflineSales: number;
  refreshPendingCount: () => void;
};

const StaffPosPermissionsContext = createContext<Ctx | null>(null);

function readCache(): StaffPosPermissions | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    return parseStaffPermissionsFromApiJson(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

function writeCache(p: StaffPosPermissions) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}

export function StaffPosPermissionsProvider({ children }: { children: ReactNode }) {
  const [permissions, setPermissions] = useState<StaffPosPermissions | null>(null);
  const [cachedPermissions, setCachedPermissions] = useState<StaffPosPermissions | null>(null);
  const [permUpdateToast, setPermUpdateToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [pendingOfflineSales, setPendingOfflineSales] = useState(0);

  const refreshPendingCount = useCallback(() => {
    setPendingOfflineSales(countPendingOfflinePosSales());
  }, []);

  const refresh = useCallback(async () => {
    try {
      const r = await fetch("/api/staff/me/permissions", { credentials: "include", cache: "no-store" });
      if (r.ok) {
        const data = parseStaffPermissionsFromApiJson(await r.json());
        if (data) {
          setPermissions(data);
          writeCache(data);
          setCachedPermissions(data);
        } else {
          setPermissions(null);
        }
      } else {
        setPermissions(null);
      }
    } catch {
      setPermissions(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const c = readCache();
    if (c) setCachedPermissions(c);
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const h = () => void refresh();
    window.addEventListener(STAFF_SHOP_REALTIME_EVENT, h as EventListener);
    return () => window.removeEventListener(STAFF_SHOP_REALTIME_EVENT, h as EventListener);
  }, [refresh]);

  useEffect(() => {
    const onSocketPerm = (e: Event) => {
      const d = (e as CustomEvent<StaffPosPermissionsSocketDetail>).detail;
      if (!d) return;
      if ("refetch" in d && d.refetch) {
        void refresh().then(() => {
          setPermUpdateToast("Permissions updated by admin");
          window.setTimeout(() => setPermUpdateToast(null), 4000);
        });
        return;
      }
      if ("permissions" in d && d.permissions && typeof d.permissions.userId === "number") {
        setPermissions(d.permissions);
        writeCache(d.permissions);
        setCachedPermissions(d.permissions);
        setLoading(false);
        setPermUpdateToast("Permissions updated by admin");
        window.setTimeout(() => setPermUpdateToast(null), 4000);
      }
    };
    window.addEventListener(STAFF_POS_PERMISSIONS_SOCKET_EVENT, onSocketPerm as EventListener);
    return () =>
      window.removeEventListener(STAFF_POS_PERMISSIONS_SOCKET_EVENT, onSocketPerm as EventListener);
  }, [refresh]);

  useEffect(() => {
    refreshPendingCount();
  }, [refreshPendingCount]);

  useEffect(() => {
    const up = () => setIsOnline(true);
    const down = () => setIsOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  /** Auto-sync offline sales when browser goes online or after permissions load. */
  useEffect(() => {
    if (!isOnline || loading) return;
    let cancelled = false;
    void (async () => {
      const { synced } = await flushOfflinePosSalesQueue();
      if (!cancelled && synced > 0) {
        refreshPendingCount();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOnline, loading, refreshPendingCount]);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "visible" && navigator.onLine) {
        void flushOfflinePosSalesQueue().then(({ synced }) => {
          if (synced > 0) refreshPendingCount();
        });
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [refreshPendingCount]);

  useEffect(() => {
    const onOnline = () => {
      void flushOfflinePosSalesQueue().then(({ synced }) => {
        if (synced > 0) refreshPendingCount();
      });
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [refreshPendingCount]);

  const value = useMemo(
    () => ({
      permissions,
      loading,
      cachedPermissions,
      refresh,
      isOnline,
      pendingOfflineSales,
      refreshPendingCount,
    }),
    [permissions, loading, cachedPermissions, refresh, isOnline, pendingOfflineSales, refreshPendingCount]
  );

  return (
    <StaffPosPermissionsContext.Provider value={value}>
      {children}
      {permUpdateToast ? (
        <div
          role="status"
          className="pointer-events-none fixed bottom-20 left-1/2 z-[100] max-w-[min(90vw,20rem)] -translate-x-1/2 rounded-lg bg-neutral-900 px-4 py-2.5 text-center text-sm text-white shadow-lg dark:bg-neutral-100 dark:text-neutral-900"
        >
          {permUpdateToast}
        </div>
      ) : null}
    </StaffPosPermissionsContext.Provider>
  );
}

export function useStaffPosPermissions(): Ctx {
  const ctx = useContext(StaffPosPermissionsContext);
  if (!ctx) {
    return {
      permissions: null,
      loading: true,
      cachedPermissions: null,
      refresh: async () => {},
      isOnline: true,
      pendingOfflineSales: 0,
      refreshPendingCount: () => {},
    };
  }
  return ctx;
}

/** Effective permissions for gating: live when online, else last cached (offline). */
export function useEffectiveStaffPosPermissions(): StaffPosPermissions | null {
  const { permissions, cachedPermissions, isOnline, loading } = useStaffPosPermissions();
  if (isOnline && !loading && permissions) return permissions;
  if (!isOnline && cachedPermissions) return cachedPermissions;
  if (permissions) return permissions;
  return cachedPermissions;
}

/** Alias for mobile / product naming. */
export const StaffPermissionsProvider = StaffPosPermissionsProvider;

export function useStaffPermissions(): Ctx {
  return useStaffPosPermissions();
}
