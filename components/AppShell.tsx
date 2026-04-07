"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from "react";
import { Smartphone, Menu } from "lucide-react";
import { useIsMobile } from "@/hooks/useIsMobile";
import GlobalSearch from "./GlobalSearch";
import CloudSyncStatus from "./CloudSyncStatus";
import { ShopSwitcher } from "./ShopSwitcher";
import ZakatReminder from "./ZakatReminder";
import { ROLES } from "@/lib/admin-context";
import { AdminSidebar } from "./sidebars/AdminSidebar";
import { ModuleSidebar } from "./sidebars/ModuleSidebar";
import { StaffSidebar } from "./sidebars/StaffSidebar";
import { AirasoftLogo } from "./AirasoftLogo";
import { CalculatorSlidePanel } from "./tools/CalculatorSlidePanel";
import { KhataSlidePanel } from "./tools/KhataSlidePanel";
import { ExpensesSlidePanel } from "./ExpensesSlidePanel";
import { CloseDayModal } from "./CloseDayModal";
import { StaffAccessModal } from "./StaffAccessModal";
import { prefetchLanStaffAccess } from "@/lib/lan-staff-access-cache";
import { canCallLanStatusApi } from "@/lib/lan-status-policy";
import { StaffMobileBottomNav, staffMobileNavBottomPaddingClass } from "./pwa/StaffMobileBottomNav";
import { staffCacheSet } from "@/lib/offline-sync";
import { InstallAppChip } from "./pwa/InstallAppButton";
import { STAFF_SHOP_REALTIME_EVENT } from "@/lib/staff-shop-realtime";
import { isStaff, isStaffAppAllowedPath } from "@/lib/staff-mode";
import { StaffDeviceHeartbeat } from "@/components/staff/StaffDeviceHeartbeat";
import { AdminShopSocketBridge } from "@/components/admin/AdminShopSocketBridge";
import { ApprovalRequestsDock } from "@/components/admin/ApprovalRequestsDock";
import { isOwnerOrManager } from "@/lib/staff-permissions";

type AdminShopNotification = {
  id: number;
  type: string;
  title: string;
  message: string;
  createdAt: string;
};

export default function AppShell({
  children,
  /** Set in `app/(admin)/layout.tsx` — never use staff mobile chrome (sidebar + desktop header for shop). */
  forceDesktopChrome,
}: {
  children: React.ReactNode;
  forceDesktopChrome?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const normalizedPath = useMemo(() => {
    if (!pathname) return "";
    return pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  }, [pathname]);
  const go = useCallback(
    (to: string) => {
      router.replace(to);
    },
    [router]
  );
  /** Login, register, activate, admin login — never run staff-mobile redirect / audit enforcement here */
  const isPublicAuthRoute = useMemo(
    () => ["/login", "/register", "/activate", "/admin/login"].includes(normalizedPath),
    [normalizedPath]
  );
  const isPrintPage = pathname?.startsWith("/print/");
  const isLiveTV = pathname?.includes("/marketing/lucky-draw/live");
  const [searchOpen, setSearchOpen] = useState(false);
  const [openQuickAdd, setOpenQuickAdd] = useState(false);
  const [openCalculator, setOpenCalculator] = useState(false);
  const [openKhata, setOpenKhata] = useState(false);
  const [openExpenses, setOpenExpenses] = useState(false);
  const [openCloseDay, setOpenCloseDay] = useState(false);
  /** Staff Access (Same WiFi) modal */
  const [open, setOpen] = useState(false);
  const [openProfileMenu, setOpenProfileMenu] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const isMobile = useIsMobile();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [sessionIsDemo, setSessionIsDemo] = useState(false);
  /** Public auth pages must not use stale role for redirects (middleware vs client loop). */
  const effectiveUserRole = isPublicAuthRoute ? null : userRole;
  const [adminControl, setAdminControl] = useState({
    posEnabled: true,
    scannerEnabled: true,
    salesEnabled: true,
  });
  const [livePopup, setLivePopup] = useState<AdminShopNotification | null>(null);
  const lastPushIdRef = useRef<number>(0);

  useLayoutEffect(() => {
    if (!isPublicAuthRoute) return;
    setUserRole(null);
    setUserName(null);
    setSessionIsDemo(false);
  }, [isPublicAuthRoute]);

  useEffect(() => {
    if (isPublicAuthRoute) return;
    if (!pathname || isPrintPage) return;
    fetch("/api/auth/me", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.role != null) setUserRole(data.role);
        setUserName(data?.name?.trim() || data?.username || null);
        setSessionIsDemo(data?.isDemo === true);
      })
      .catch(() => {});
  }, [pathname, isPublicAuthRoute, isPrintPage]);

  const isSuperAdmin = effectiveUserRole === ROLES.SUPER_ADMIN;
  const isShopOwner = ["OWNER", "SHOP_ADMIN"].includes(effectiveUserRole ?? "");
  /** `(admin)` route group forces desktop chrome; `(staff)` group uses JWT role (STAFF = mobile, owner = desktop). */
  const isStaffAppChrome = forceDesktopChrome === true ? false : effectiveUserRole === "STAFF";
  /** Cashier / sales / tech: account page only — no Settings app */
  const isGranularStaffRole = ["CASHIER", "TECHNICIAN", "SALES"].includes(effectiveUserRole ?? "");
  const accountSettingsHref = isSuperAdmin
    ? "/admin/settings"
    : isGranularStaffRole
      ? "/profile"
      : "/settings";

  const [auditNavLockId, setAuditNavLockId] = useState<number | null>(null);

  const fetchAuditLock = useCallback(async () => {
    try {
      const r = await fetch("/api/staff/audit-lock", { credentials: "include" });
      const j = (await r.json()) as { locked?: boolean; auditId?: number | null };
      if (j?.locked && j.auditId != null && Number.isFinite(Number(j.auditId))) {
        setAuditNavLockId(Number(j.auditId));
      } else {
        setAuditNavLockId(null);
      }
    } catch {
      setAuditNavLockId(null);
    }
  }, []);

  useEffect(() => {
    if (!isStaffAppChrome || isPublicAuthRoute) {
      setAuditNavLockId(null);
      return;
    }
    void fetchAuditLock();
    const t = window.setInterval(() => void fetchAuditLock(), 15000);
    return () => window.clearInterval(t);
  }, [isStaffAppChrome, isPublicAuthRoute, fetchAuditLock]);

  useEffect(() => {
    if (!isStaffAppChrome || isPublicAuthRoute) return;
    const h = () => void fetchAuditLock();
    window.addEventListener(STAFF_SHOP_REALTIME_EVENT, h);
    return () => window.removeEventListener(STAFF_SHOP_REALTIME_EVENT, h);
  }, [isStaffAppChrome, isPublicAuthRoute, fetchAuditLock]);

  useEffect(() => {
    if (!isStaffAppChrome || isPublicAuthRoute || auditNavLockId == null || !pathname) return;
    const prefix = `/stock-audit/${auditNavLockId}`;
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return;
    go(prefix);
  }, [isStaffAppChrome, isPublicAuthRoute, auditNavLockId, pathname, go]);

  const showAdminApprovalChrome =
    !isPublicAuthRoute &&
    !isPrintPage &&
    !isLiveTV &&
    !isStaffAppChrome &&
    isOwnerOrManager(effectiveUserRole ?? "");

  const isStaffRouteAllowed = useMemo(() => {
    if (!pathname) return false;
    if (effectiveUserRole !== "STAFF") return true;
    if (auditNavLockId != null) {
      const prefix = `/stock-audit/${auditNavLockId}`;
      return pathname === prefix || pathname.startsWith(`${prefix}/`);
    }
    return isStaffAppAllowedPath(pathname);
  }, [pathname, auditNavLockId, effectiveUserRole]);

  /** Warm session-scoped caches for staff mobile (faster repeat views; safe with credentials). */
  useEffect(() => {
    if (!isStaffAppChrome || isPublicAuthRoute) return;
    const ctrl = new AbortController();
    fetch("/api/features", { credentials: "include", signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) staffCacheSet("features", d);
      })
      .catch(() => {});
    const salesUrl = isStaff(userRole ?? "") ? "/api/sales/history" : "/api/sales";
    fetch(salesUrl, { credentials: "include", signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d)) staffCacheSet("sales_list", d);
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [isStaffAppChrome, isPublicAuthRoute, userRole]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        if (effectiveUserRole !== ROLES.SUPER_ADMIN) setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [effectiveUserRole]);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      const searchEl = document.querySelector("[data-global-search]");
      if (searchEl && !searchEl.contains(target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [searchOpen]);

  useEffect(() => {
    if (!openQuickAdd) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      const quickAddEl = document.querySelector("[data-quick-add]");
      if (quickAddEl && !quickAddEl.contains(target)) {
        setOpenQuickAdd(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [openQuickAdd]);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  /** LAN staff-access: preload only for roles allowed by GET /api/lan/status (avoids 403 spam for STAFF/cashier). */
  useEffect(() => {
    if (isPublicAuthRoute || isPrintPage || isLiveTV || effectiveUserRole === ROLES.SUPER_ADMIN) return;
    if (!canCallLanStatusApi(effectiveUserRole)) return;
    prefetchLanStaffAccess().catch(() => {});
    const id = window.setInterval(() => {
      prefetchLanStaffAccess(false).catch(() => {});
    }, 5000);
    return () => window.clearInterval(id);
  }, [isPublicAuthRoute, isPrintPage, isLiveTV, effectiveUserRole]);

  useEffect(() => {
    if (!openProfileMenu) return;
    const onDocClick = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setOpenProfileMenu(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [openProfileMenu]);

  /** Keep staff on allowed mobile paths — but never fight mandatory audit lock (that would loop). */
  useEffect(() => {
    if (isPublicAuthRoute || !isStaffAppChrome || !pathname) return;
    if (auditNavLockId != null) return;
    if (!effectiveUserRole) return;
    if (!isStaffRouteAllowed) {
      go("/staff/pos");
    }
  }, [
    isPublicAuthRoute,
    isStaffAppChrome,
    effectiveUserRole,
    isStaffRouteAllowed,
    pathname,
    go,
    auditNavLockId,
  ]);

  useEffect(() => {
    if (isPublicAuthRoute || isPrintPage || isLiveTV || effectiveUserRole === ROLES.SUPER_ADMIN) return;
    let active = true;
    let timer: number | null = null;

    const pullControl = async () => {
      try {
        const qs = lastPushIdRef.current > 0 ? `?sinceId=${lastPushIdRef.current}` : "";
        const res = await fetch(`/api/shop/push-control${qs}`, { credentials: "include" });
        if (!res.ok) return;
        const data = await res.json();
        if (!active) return;
        if (data?.controls) {
          setAdminControl({
            posEnabled: data.controls.posEnabled !== false,
            scannerEnabled: data.controls.scannerEnabled !== false,
            salesEnabled: data.controls.salesEnabled !== false,
          });
        }
        if (Array.isArray(data?.notifications) && data.notifications.length > 0) {
          const latest = data.notifications[data.notifications.length - 1] as AdminShopNotification;
          if (latest?.id && latest.id > lastPushIdRef.current) {
            lastPushIdRef.current = latest.id;
            setLivePopup(latest);
            window.setTimeout(() => {
              setLivePopup((prev) => (prev?.id === latest.id ? null : prev));
            }, 5000);
          }
        }
      } catch {
        // best-effort polling only
      }
    };

    void pullControl();
    timer = window.setInterval(() => {
      void pullControl();
    }, 7000);
    return () => {
      active = false;
      if (timer) window.clearInterval(timer);
    };
  }, [isPublicAuthRoute, isPrintPage, isLiveTV, effectiveUserRole]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    router.refresh();
  };

  if (isPublicAuthRoute || isPrintPage || isLiveTV) {
    return <>{children}</>;
  }

  const sidebarNavExpanded = isMobile;
  /** STAFF app: bottom nav only — no admin sidebars */
  const hideSidebarForStaffApp = isStaffAppChrome;
  /** STAFF on POS: minimal chrome + full-bleed content */
  const staffPosFullBleed = isStaffAppChrome && pathname === "/staff/pos";
  /** Bottom tabs: Home (POS) · Dashboard · History · Profile for STAFF */
  const showStaffMobileBottomNav = Boolean(
    isStaffAppChrome &&
      auditNavLockId == null &&
      (pathname === "/staff/dashboard" ||
        pathname === "/staff/pos" ||
        pathname === "/staff/history" ||
        (pathname?.startsWith("/staff/history/") ?? false) ||
        pathname === "/staff/profile" ||
        (pathname?.startsWith("/staff/profile/") ?? false) ||
        pathname === "/staff/notifications" ||
        (pathname?.startsWith("/staff/notifications/") ?? false))
  );

  const useStaffHeaderLayout = isMobile || isStaffAppChrome;

  return (
    <div className="flex h-screen overflow-hidden bg-white">
      {!hideSidebarForStaffApp && isMobile && mobileNavOpen && (
        <button
          type="button"
          aria-label="Close menu"
          className="fixed inset-0 z-[45] bg-black/40"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Sidebar: hidden for staff mobile; drawer on other mobile; rail on desktop */}
      {!hideSidebarForStaffApp && (
        <aside
          className={`fixed left-0 top-0 z-50 h-screen flex flex-col border-r border-slate-200 overflow-hidden shrink-0 ${
            isMobile
              ? `w-[min(100vw-3rem,18rem)] max-w-[288px] transition-transform duration-300 ease-out ${
                  mobileNavOpen ? "translate-x-0" : "-translate-x-full"
                } ${!isSuperAdmin && isShopOwner ? "bg-slate-50" : "bg-white"}`
              : !isSuperAdmin && isShopOwner
                ? "w-64 bg-slate-50 translate-x-0"
                : "group z-40 w-16 hover:w-60 bg-white transition-[width] duration-300 ease-in-out translate-x-0"
          }`}
        >
          {isSuperAdmin ? (
            <AdminSidebar navExpanded={sidebarNavExpanded} />
          ) : isShopOwner ? (
            <ModuleSidebar isMobile={isMobile} />
          ) : (
            <StaffSidebar navExpanded={sidebarNavExpanded} />
          )}
        </aside>
      )}

      <div
        className={`flex-1 flex flex-col min-w-0 min-h-0 w-full ${
          hideSidebarForStaffApp
            ? "ml-0"
            : isMobile
              ? "ml-0"
              : !isSuperAdmin && isShopOwner
                ? "ml-64"
                : "ml-16"
        }`}
      >
        {useStaffHeaderLayout ? (
          isStaffAppChrome && staffPosFullBleed ? null : (
            <>
          <header
            className={`shrink-0 flex items-center gap-2 px-3 bg-white border-b border-slate-200 shadow-sm ${
              staffPosFullBleed ? "min-h-[44px] h-11 py-0.5" : "min-h-[48px] h-12"
            }`}
          >
            {!hideSidebarForStaffApp ? (
              <button
                type="button"
                aria-label="Open menu"
                onClick={() => setMobileNavOpen(true)}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
              >
                <Menu className="h-6 w-6" strokeWidth={2} />
              </button>
            ) : (
              <span className="inline-block h-11 w-11 shrink-0" aria-hidden />
            )}
            <h1 className="flex-1 text-center text-base font-semibold text-slate-900 truncate px-1">
              {isSuperAdmin ? "Airasoft Admin" : staffPosFullBleed ? "POS" : "Airasoft POS"}
            </h1>
            <div className="flex items-center gap-1 shrink-0">
              {!isSuperAdmin && !staffPosFullBleed && !isStaffAppChrome &&
                (searchOpen ? (
                  <button
                    type="button"
                    onClick={() => setSearchOpen(false)}
                    className="h-11 min-w-[44px] px-2 text-sm font-medium text-slate-600"
                  >
                    Done
                  </button>
                ) : (
                  <button
                    type="button"
                    aria-label="Search"
                    onClick={() => setSearchOpen(true)}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </button>
                ))}
              <div className="relative shrink-0" ref={profileMenuRef}>
                <button
                  type="button"
                  onClick={() => setOpenProfileMenu(!openProfileMenu)}
                  className="w-11 h-11 rounded-full bg-slate-200 flex items-center justify-center text-sm font-semibold text-slate-700 hover:bg-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2 shadow-sm"
                  title="Account menu"
                  aria-label="Account menu"
                  aria-expanded={openProfileMenu}
                >
                  {(userName || "U").charAt(0).toUpperCase()}
                </button>
                {openProfileMenu && (
                  <div className="absolute right-0 mt-2 w-52 py-1 bg-white rounded-lg border border-slate-200 shadow-lg z-[60]">
                    <div className="px-4 py-2 border-b border-slate-100">
                      <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Account</p>
                      <p className="text-sm font-medium text-slate-800 truncate">{userName || "User"}</p>
                    </div>
                    {isStaffAppChrome ? (
                      <Link
                        href="/staff/profile"
                        onClick={() => setOpenProfileMenu(false)}
                        className="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                        Profile
                      </Link>
                    ) : (
                      <Link
                        href={accountSettingsHref}
                        onClick={() => setOpenProfileMenu(false)}
                        className="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                        {isGranularStaffRole ? "Account" : "Profile"}
                      </Link>
                    )}
                    {!isGranularStaffRole && !isStaffAppChrome && (
                    <Link
                      href={isSuperAdmin ? "/admin/settings" : "/settings"}
                      onClick={() => setOpenProfileMenu(false)}
                      className="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      Settings
                    </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setOpenProfileMenu(false);
                        handleLogout();
                      }}
                      className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 text-left"
                    >
                      <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                      </svg>
                      Logout
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>
          {searchOpen && !isSuperAdmin && !staffPosFullBleed && !isStaffAppChrome && (
            <div className="shrink-0 border-b border-slate-200 bg-white px-3 py-2" data-global-search>
              <GlobalSearch
                isOpen={searchOpen}
                onClose={() => setSearchOpen(false)}
                inputRef={searchInputRef}
                pathname={pathname ?? ""}
              />
            </div>
          )}
            </>
          )
        ) : (
          <header className="h-14 shrink-0 flex items-center gap-3 px-4 sm:px-6 bg-white border-b border-slate-200 shadow-sm">
          {/* Left: Logo, Khata, Calculator, Add */}
          <div className="flex items-center gap-2 shrink-0">
            <Link href={isSuperAdmin ? "/admin/dashboard" : "/dashboard"} className="shrink-0" aria-label="Airasoft Home">
              <AirasoftLogo size={28} />
            </Link>
            {!isSuperAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setOpenKhata(true)}
                  className="p-2.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-800 transition-colors shadow-sm"
                  title="Khata"
                  aria-label="Khata"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => setOpenCalculator(true)}
                  className="p-2.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-800 transition-colors shadow-sm"
                  title="Calculator"
                  aria-label="Calculator"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  </svg>
                </button>
                <div className="relative" data-quick-add>
                  <button
                    type="button"
                    onClick={() => setOpenQuickAdd(!openQuickAdd)}
                    className="inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors shadow-sm"
                  >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3m0 0v3m0-3h3m-3 0H9m-2-5a4 4 0 11-8 0 4 4 0 018 0z" />
                    </svg>
                    Add
                  </button>
                  {openQuickAdd && (
                    <div className="absolute left-0 mt-2 w-56 bg-white shadow-lg rounded-lg border border-slate-200 z-50 py-1">
                      <Link
                        href="/pos"
                        onClick={() => setOpenQuickAdd(false)}
                        className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
                      >
                        POS Sale
                      </Link>
                      <Link
                        href="/used-phones/intake"
                        onClick={() => setOpenQuickAdd(false)}
                        className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
                      >
                        Used Phone Intake
                      </Link>
                      <Link
                        href="/customers"
                        onClick={() => setOpenQuickAdd(false)}
                        className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
                      >
                        Add Customer
                      </Link>
                      <Link
                        href="/dealers/new"
                        onClick={() => setOpenQuickAdd(false)}
                        className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
                      >
                        Add Dealer
                      </Link>
                      <Link
                        href="/purchase"
                        onClick={() => setOpenQuickAdd(false)}
                        className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
                      >
                        New Purchase
                      </Link>
                      <Link
                        href="/dealer-payments"
                        onClick={() => setOpenQuickAdd(false)}
                        className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
                      >
                        Dealer Payment
                      </Link>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Center: Search bar - expands to use available space */}
          <div className="flex-1 min-w-0 flex items-center justify-center px-2 sm:px-4">
            {!isSuperAdmin && (searchOpen ? (
              <div className="w-full max-w-2xl flex items-center gap-2" data-global-search>
                <GlobalSearch
                  isOpen={searchOpen}
                  onClose={() => setSearchOpen(false)}
                  inputRef={searchInputRef}
                  pathname={pathname ?? ""}
                />
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  className="text-sm text-slate-500 hover:text-slate-700 shrink-0"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="w-full max-w-xl mx-auto px-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 hover:border-slate-300 transition-all text-left flex items-center gap-2 min-h-[40px] shadow-sm"
              >
                <svg className="w-4 h-4 shrink-0 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <span className="flex-1 truncate">Search or Scan IMEI, Model, Invoice...</span>
                <kbd className="hidden sm:inline-flex px-1.5 py-0.5 text-xs font-mono bg-slate-200 rounded shrink-0">⌘K</kbd>
              </button>
            ))}
          </div>

          {/* Right: Avatar */}
          <div className="flex items-center shrink-0">
            <div className="relative shrink-0" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setOpenProfileMenu(!openProfileMenu)}
                className="w-9 h-9 rounded-full bg-slate-200 flex items-center justify-center text-sm font-semibold text-slate-700 hover:bg-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2 transition-colors shrink-0 shadow-sm"
                title="Account menu"
                aria-label="Account menu"
                aria-expanded={openProfileMenu}
              >
                {(userName || "U").charAt(0).toUpperCase()}
              </button>
              {openProfileMenu && (
                <div className="absolute right-0 mt-2 w-52 py-1 bg-white rounded-lg border border-slate-200 shadow-lg z-50">
                  <div className="px-4 py-2 border-b border-slate-100">
                    <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Account</p>
                    <p className="text-sm font-medium text-slate-800 truncate">{userName || "User"}</p>
                  </div>
                  <Link
                    href={accountSettingsHref}
                    onClick={() => setOpenProfileMenu(false)}
                    className="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    {isGranularStaffRole ? "Account" : "Profile"}
                  </Link>
                  {!isGranularStaffRole && (
                  <Link
                    href={isSuperAdmin ? "/admin/settings" : "/settings"}
                    onClick={() => setOpenProfileMenu(false)}
                    className="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    Settings
                  </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setOpenProfileMenu(false);
                      handleLogout();
                    }}
                    className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 text-left"
                  >
                    <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                    </svg>
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        )}

        {/* Action Toolbar: Model Monitor | Staff Monitor | Expenses | Close Day */}
        {!isSuperAdmin && !isStaffAppChrome && (
          <div
            className={`shrink-0 flex flex-wrap items-center gap-2 bg-slate-50 border-b border-slate-200 py-3 ${
              isMobile ? "flex-col px-3" : "justify-center sm:justify-between px-4 sm:px-6"
            }`}
          >
            <div
              className={`flex flex-wrap items-center gap-2 ${
                isMobile ? "w-full flex-col" : "justify-center sm:justify-start w-full sm:w-auto"
              }`}
            >
              {isShopOwner && (
                <>
                  <Link
                    href="/reports/top-profit-models"
                    className={`text-sm font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:border-slate-300 transition-colors shadow-sm inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 ${
                      isMobile ? "w-full" : ""
                    }`}
                  >
                    Model Monitor
                  </Link>
                  <Link
                    href="/staff/monitoring"
                    className={`text-sm font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:border-slate-300 transition-colors shadow-sm inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 ${
                      isMobile ? "w-full" : ""
                    }`}
                  >
                    Staff Monitor
                  </Link>
                </>
              )}
              {isShopOwner && (
                <>
                  <button
                    type="button"
                    onClick={() => setOpenExpenses(true)}
                    className={`text-sm font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:border-slate-300 transition-colors shadow-sm inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 ${
                      isMobile ? "w-full" : ""
                    }`}
                  >
                    <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Expenses
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(true)}
                    className={`text-sm font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:border-slate-300 transition-colors shadow-sm inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 ${
                      isMobile ? "w-full" : ""
                    }`}
                  >
                    <Smartphone className="w-4 h-4 text-slate-500" strokeWidth={2} />
                    Staff Access
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpenCloseDay(true)}
                    className={`text-sm font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 hover:border-slate-300 transition-colors shadow-sm inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 ${
                      isMobile ? "w-full" : ""
                    }`}
                  >
                    <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                    Close Day
                  </button>
                </>
              )}
            </div>
            <div
              className={`flex items-center gap-2 shrink-0 ${
                isMobile ? "w-full flex-wrap justify-center pt-1" : ""
              }`}
            >
              <ShopSwitcher />
              <CloudSyncStatus />
              {isStaffAppChrome && !staffPosFullBleed ? <InstallAppChip /> : null}
            </div>
          </div>
        )}

        {/* Content - scrolls independently */}
        <main
          className={`flex-1 min-h-0 min-w-0 w-full max-w-full bg-white ${
            staffPosFullBleed
              ? `flex flex-col overflow-hidden p-0 ${staffMobileNavBottomPaddingClass()}`
              : `overflow-y-auto overflow-x-auto max-md:p-4 p-6 ${showStaffMobileBottomNav ? staffMobileNavBottomPaddingClass() : ""}`
          }`}
        >
          {sessionIsDemo && !isSuperAdmin && (
            <div
              className="mx-2 mt-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-950"
              role="status"
            >
              <span className="font-semibold text-sky-900">You are in Demo Mode</span>
              <span className="text-sky-800">
                {" "}
                · Sample workspace; data may reset on sign-in. Permanent deletes and some changes are disabled.
              </span>
            </div>
          )}
          {(!adminControl.posEnabled || !adminControl.scannerEnabled || !adminControl.salesEnabled) && (
            <div className="mx-2 mt-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Admin control active:
              {!adminControl.posEnabled ? " POS disabled." : ""}
              {!adminControl.scannerEnabled ? " Scanner disabled." : ""}
              {!adminControl.salesEnabled ? " Sales disabled." : ""}
            </div>
          )}
          {children}
        </main>
      </div>
      {!staffPosFullBleed && !isStaffAppChrome && <ZakatReminder />}
      <CalculatorSlidePanel
        open={openCalculator}
        onClose={() => setOpenCalculator(false)}
      />
      {openKhata && (
        <KhataSlidePanel onClose={() => setOpenKhata(false)} />
      )}
      <ExpensesSlidePanel
        open={openExpenses}
        onClose={() => setOpenExpenses(false)}
      />
      <CloseDayModal
        open={openCloseDay}
        onClose={() => setOpenCloseDay(false)}
      />
      <StaffAccessModal open={open} onClose={() => setOpen(false)} />
      {showStaffMobileBottomNav ? <StaffMobileBottomNav /> : null}
      {livePopup ? (
        <div className="fixed right-3 top-3 z-[90] w-[min(92vw,360px)] rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="px-3 py-2 border-b border-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-500">
            {livePopup.type}
          </div>
          <div className="p-3">
            <p className="text-sm font-semibold text-slate-900">{livePopup.title}</p>
            <p className="mt-1 text-sm text-slate-700">{livePopup.message}</p>
          </div>
        </div>
      ) : null}
      {showAdminApprovalChrome ? (
        <>
          <AdminShopSocketBridge />
          <ApprovalRequestsDock userRole={effectiveUserRole} />
        </>
      ) : null}
      <StaffDeviceHeartbeat
        role={effectiveUserRole}
        disabled={isPublicAuthRoute || Boolean(isPrintPage) || isLiveTV}
      />
    </div>
  );
}
