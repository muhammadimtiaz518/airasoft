"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  Bell,
  ClipboardList,
  Package,
  Settings,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";
import type { StaffFeaturePermissions } from "@/lib/staff-feature-permissions-shared";
import type { StaffUiPermissions } from "@/lib/staff-ui-permissions-shared";
import type { StaffDashboardButton } from "@/lib/staff-dashboard-actions";
import type { LucideIcon } from "lucide-react";
import { STAFF_SHOP_REALTIME_EVENT } from "@/lib/staff-shop-realtime";
import { StaffMobileFab } from "@/components/staff/StaffMobileFab";
import { FeatureCard, type FeatureCardBadge } from "@/components/staff/FeatureCard";
import { useStaffBranding } from "@/components/staff/StaffBrandingProvider";

type SpotlightTask = {
  id: number;
  title: string;
  description: string | null;
  type: string;
  status: string;
  dueDate: string | null;
};

type ForcedAudit = {
  id: number;
  auditType: string;
  date: string;
  status: string;
  lockDashboard?: boolean;
};

type NavShortcut = { id: string; label: string; href: string };

type AuditRow = { id: number; auditType: string; status: string; date: string };

type InboxRow = {
  id: number;
  type: string;
  title: string;
  message: string;
  read: boolean;
  link: string | null;
};

type PerfPayload = {
  today: { amount: number; count: number };
  month: { amount: number; count: number };
  ranking: { place: number | null; of: number };
};

type StaffMeFeature = {
  key: string;
  label: string;
  icon: string;
  enabled: boolean;
  route: string;
  badge?: FeatureCardBadge;
};

type DashboardPayload = {
  name?: string;
  role?: string;
  shopId?: number;
  staffKind?: string;
  permissions?: string[];
  tasks?: SpotlightTask[];
  audits?: AuditRow[];
  audit?: ForcedAudit | null;
  shop?: { id: number; name: string };
  navShortcuts?: NavShortcut[];
  buttons?: StaffDashboardButton[];
  spotlightTask?: SpotlightTask | null;
  forcedAudit?: ForcedAudit | null;
  pollIntervalMs?: number;
  permissionsDetail?: StaffFeaturePermissions;
};

const ICON_BY_BUTTON_ID: Record<string, LucideIcon> = {
  daily_sales: BarChart3,
  stock_check: Package,
  tasks: ClipboardList,
};

/** Shown as wide horizontal row (spec), not in 2-col grid */
const SECONDARY_BUTTON_IDS = new Set(["daily_sales", "stock_check"]);

const GLASS_CARD =
  "rounded-[22px] border border-white/[0.12] bg-white/[0.07] backdrop-blur-xl backdrop-saturate-150 shadow-[0_8px_32px_-8px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.14),inset_0_0_40px_rgba(255,255,255,0.03)]";

function fmtMoney(n: number) {
  return (Number.isFinite(n) ? n : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

function DashboardSkeleton() {
  return (
    <div className="min-h-[100dvh] relative overflow-hidden">
      <div className="pointer-events-none fixed inset-0 bg-[#070512]" />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#1a0a2e] via-[#0c1228] to-[#061a1f]" />
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_100%_70%_at_50%_-10%,rgba(124,58,237,0.45),transparent_55%)]" />
      <div className="relative max-w-lg mx-auto px-4 pt-8 pb-40 space-y-6 animate-pulse">
        <div className="flex justify-between items-start">
          <div className="flex gap-4">
            <div className="h-[60px] w-[60px] rounded-full bg-white/10" />
            <div className="space-y-2 pt-1">
              <div className="h-5 w-40 rounded-lg bg-white/10" />
              <div className="h-4 w-24 rounded bg-white/5" />
              <div className="h-3 w-16 rounded bg-white/5" />
            </div>
          </div>
          <div className="h-11 w-11 rounded-[20px] bg-white/10" />
        </div>
        <div className="h-32 rounded-[24px] bg-white/10" />
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 rounded-[22px] bg-white/5" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function StaffDashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [startingTask, setStartingTask] = useState(false);
  const [inboxUnread, setInboxUnread] = useState<InboxRow[]>([]);
  const [perf, setPerf] = useState<PerfPayload | null>(null);
  const [staffUi, setStaffUi] = useState<StaffUiPermissions | null>(null);
  const [meFeatures, setMeFeatures] = useState<StaffMeFeature[] | null>(null);
  const inboxPerfBootstrapped = useRef(false);
  const branding = useStaffBranding();

  const loadInbox = useCallback(async () => {
    try {
      const r = await fetch("/api/staff/notifications?unreadOnly=true", {
        credentials: "include",
        cache: "no-store",
      });
      const list = r.ok ? ((await r.json()) as InboxRow[]) : [];
      setInboxUnread(Array.isArray(list) ? list : []);
    } catch {
      setInboxUnread([]);
    }
  }, []);

  const loadPerf = useCallback(async () => {
    try {
      const r = await fetch("/api/staff/me-performance", {
        credentials: "include",
        cache: "no-store",
      });
      if (!r.ok) return;
      setPerf((await r.json()) as PerfPayload);
    } catch {
      setPerf(null);
    }
  }, []);

  const load = useCallback(async (isPoll = false) => {
    if (isPoll) setRefreshing(true);
    else setLoading(true);
    try {
      const [res, uiRes, featRes] = await Promise.all([
        fetch("/api/staff/dashboard", {
          credentials: "include",
          cache: "no-store",
        }),
        fetch("/api/staff/permissions", {
          credentials: "include",
          cache: "no-store",
        }),
        fetch("/api/staff/me/features", {
          credentials: "include",
          cache: "no-store",
        }),
      ]);
      if (uiRes.ok) {
        const u = (await uiRes.json().catch(() => null)) as StaffUiPermissions | null;
        if (u && typeof u === "object" && typeof u.canSell === "boolean") {
          setStaffUi(u);
        }
      }
      if (featRes.ok) {
        const raw = (await featRes.json().catch(() => [])) as unknown;
        setMeFeatures(Array.isArray(raw) ? (raw as StaffMeFeature[]) : []);
      } else {
        setMeFeatures([]);
      }
      const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        const msg =
          typeof json.error === "string"
            ? json.error
            : res.status === 401
              ? "Session expired. Please sign in again."
              : res.status === 403
                ? "This area is only for staff accounts."
                : "Could not load dashboard.";
        setLoadError(msg);
        if (res.status === 401 && !isPoll) setData(null);
        return;
      }
      setData(json as DashboardPayload);
      setLoadError(null);
      if (!isPoll && !inboxPerfBootstrapped.current) {
        inboxPerfBootstrapped.current = true;
        void loadInbox();
        void loadPerf();
      }
    } catch {
      setLoadError("Network error. Check your connection and try again.");
      setMeFeatures([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [loadInbox, loadPerf]);

  useEffect(() => {
    if (!loadError && !data) inboxPerfBootstrapped.current = false;
  }, [loadError, data]);

  useEffect(() => {
    void load(false);
  }, [load]);

  useEffect(() => {
    const ms = data?.pollIntervalMs ?? 12000;
    const id = window.setInterval(() => {
      void load(true);
    }, ms);
    return () => window.clearInterval(id);
  }, [load, data?.pollIntervalMs]);

  useEffect(() => {
    const onRealtime = (ev: Event) => {
      const ce = ev as CustomEvent<{ type?: string }>;
      void load(true);
      if (ce.detail?.type === "NOTIFICATION" || ce.detail?.type === "TASK" || ce.detail?.type === "AUDIT") {
        void loadInbox();
      }
    };
    window.addEventListener(STAFF_SHOP_REALTIME_EVENT, onRealtime);
    return () => window.removeEventListener(STAFF_SHOP_REALTIME_EVENT, onRealtime);
  }, [load, loadInbox]);

  const forcedAudit = data?.forcedAudit ?? data?.audit ?? null;

  useEffect(() => {
    if (forcedAudit?.lockDashboard && forcedAudit?.id) {
      router.replace(`/stock-audit/${forcedAudit.id}`);
    }
  }, [forcedAudit, router]);

  const handleStartTask = async (task: SpotlightTask) => {
    setStartingTask(true);
    try {
      const res = await fetch(`/api/staff/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: "IN_PROGRESS" }),
      });
      if (!res.ok) throw new Error("Could not start task");
      router.push("/staff/tasks");
    } catch {
      setLoadError("Could not start task. Try again.");
    } finally {
      setStartingTask(false);
    }
  };

  const spotlight =
    data?.spotlightTask ??
    (Array.isArray(data?.tasks) && data.tasks.length > 0 ? data.tasks[0] : null);

  const hasPos = data?.permissionsDetail?.pos === true;
  const canSellUi = staffUi?.canSell !== false;
  const canViewSalesUi = staffUi?.canViewSales !== false;
  const showStartSale = hasPos && canSellUi;
  const displayName = data?.name?.trim() || "Staff";
  const roleLabel = data?.role ?? "";
  const initial = displayName.charAt(0).toUpperCase();
  const isStaffRoleUser = data?.role === "STAFF";

  const secondaryShortcuts = useMemo(() => {
    if (isStaffRoleUser) return [];
    if (!data?.buttons?.length) return [];
    const out: { id: string; label: string; href: string; Icon: LucideIcon }[] = [];
    for (const b of data.buttons) {
      if (!SECONDARY_BUTTON_IDS.has(b.id)) continue;
      if (b.id === "daily_sales" && !canViewSalesUi) continue;
      out.push({
        id: b.id,
        label: b.label,
        href: b.href,
        Icon: ICON_BY_BUTTON_ID[b.id] ?? Zap,
      });
    }
    return out;
  }, [data, canViewSalesUi, isStaffRoleUser]);

  const enabledMeFeatures = useMemo(() => {
    if (!meFeatures?.length) return [];
    return meFeatures.filter((f) => f.enabled === true && typeof f.route === "string");
  }, [meFeatures]);

  const spotlightActive =
    spotlight &&
    (spotlight.status === "PENDING" || spotlight.status === "IN_PROGRESS");
  const hasQuickAccess = secondaryShortcuts.length > 0;
  const hasFeatureGrid = enabledMeFeatures.length > 0;
  const hasAnyActions =
    hasFeatureGrid ||
    hasQuickAccess ||
    Boolean(spotlightActive) ||
    (!isStaffRoleUser && perf != null);

  if (loading && !data) {
    return <DashboardSkeleton />;
  }

  if (forcedAudit?.lockDashboard && forcedAudit?.id) {
    return (
      <div className="min-h-[100dvh] relative flex flex-col items-center justify-center bg-[#070512] px-6 text-center">
        <div className="absolute inset-0 bg-gradient-to-br from-amber-900/25 via-transparent to-violet-900/20" />
        <div className="relative h-12 w-12 rounded-full border-2 border-amber-400/40 border-t-amber-300 animate-spin" />
        <p className="relative mt-5 text-sm text-white/70">Opening required audit…</p>
      </div>
    );
  }

  return (
    <div
      className={`min-h-[100dvh] relative overflow-x-hidden text-white ${
        isStaffRoleUser
          ? "pb-[calc(7rem+env(safe-area-inset-bottom,0px))]"
          : showStartSale
            ? "pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))]"
            : "pb-[calc(2rem+env(safe-area-inset-bottom,0px))]"
      }`}
    >
      {/* Layered premium background — purple → blue → teal, no flat fill */}
      <div className="pointer-events-none fixed inset-0 bg-[#070512]" />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#1e0b3a] via-[#0a1535] to-[#042a2e]" />
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_110%_75%_at_50%_-15%,rgba(139,92,246,0.42),transparent_58%)]" />
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_70%_55%_at_100%_35%,rgba(37,99,235,0.22),transparent_50%)]" />
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_85%_50%_at_0%_85%,rgba(20,184,166,0.18),transparent_48%)]" />
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_50%_55%,rgba(59,130,246,0.08),transparent_42%)]" />

      {/* Soft orbs behind hero / content */}
      <div className="pointer-events-none fixed left-1/2 top-[28%] h-64 w-64 -translate-x-1/2 rounded-full bg-violet-500/20 blur-[80px]" />
      <div className="pointer-events-none fixed right-[-10%] top-[42%] h-48 w-48 rounded-full bg-teal-400/15 blur-[64px]" />

      <div className="relative max-w-lg mx-auto px-4 pt-6">
        {refreshing ? (
          <div className="flex justify-end mb-2">
            <span className="text-[10px] font-medium uppercase tracking-widest text-white/35">
              Syncing
            </span>
          </div>
        ) : null}

        {/* Header — avatar + name → profile; settings top-right only */}
        <header className="flex items-start justify-between gap-4 mb-8">
          <button
            type="button"
            onClick={() => router.push("/staff/profile")}
            className="flex items-center gap-4 min-w-0 text-left rounded-2xl -m-2 p-2 pr-3 transition-colors hover:bg-white/[0.06] active:bg-white/[0.08] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/50"
            aria-label="Open profile"
          >
            <div className="relative shrink-0 h-[60px] w-[60px]">
              <div
                className="staff-dashboard-avatar-ring absolute -inset-1 rounded-full opacity-95 blur-[3px]"
                style={{
                  background: `linear-gradient(135deg, var(--staff-brand, #14b8a6), var(--staff-brand-soft, #5eead4), #8b5cf6)`,
                }}
                aria-hidden
              />
              <div
                className="absolute -inset-0.5 rounded-full opacity-85"
                style={{
                  background: `linear-gradient(135deg, var(--staff-brand, #14b8a6), #6366f1)`,
                }}
              />
              <div className="relative flex h-full w-full items-center justify-center rounded-full border border-white/20 bg-gradient-to-br from-white/[0.18] to-white/[0.06] text-lg font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_8px_24px_-8px_rgba(0,0,0,0.4)] backdrop-blur-xl">
                {initial}
              </div>
            </div>
            <div className="min-w-0">
              {branding.loaded ? (
                <p
                  className="text-[10px] font-bold uppercase tracking-[0.22em] truncate mb-0.5"
                  style={{ color: "var(--staff-brand-soft, rgba(165,243,252,0.85))" }}
                >
                  {branding.headerTitle}
                </p>
              ) : (
                <div className="mb-0.5 h-3 w-28 rounded bg-white/10 animate-pulse" aria-hidden />
              )}
              <h1 className="text-xl font-semibold tracking-tight text-white truncate">{displayName}</h1>
              {roleLabel ? (
                <p className="mt-0.5 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-200/75">
                  {roleLabel}
                </p>
              ) : null}
            </div>
          </button>
          {!isStaffRoleUser ? (
            <div className="flex items-start gap-2 shrink-0">
              <Link
                href="/staff/notifications"
                className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.09] backdrop-blur-2xl text-white/95 shadow-[0_0_28px_-6px_rgba(139,92,246,0.5),inset_0_1px_0_rgba(255,255,255,0.2)] transition-all duration-300 hover:border-white/25 hover:bg-white/[0.14] active:scale-[0.95]"
                aria-label="Notifications"
              >
                <Bell className="h-5 w-5" strokeWidth={2} />
                {inboxUnread.length > 0 ? (
                  <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow-lg">
                    {inboxUnread.length > 9 ? "9+" : inboxUnread.length}
                  </span>
                ) : null}
              </Link>
              <button
                type="button"
                onClick={() => router.push("/staff/settings")}
                className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.09] backdrop-blur-2xl text-white/95 shadow-[0_0_28px_-6px_rgba(139,92,246,0.5),inset_0_1px_0_rgba(255,255,255,0.2)] transition-all duration-300 hover:border-white/25 hover:bg-white/[0.14] hover:shadow-[0_0_36px_-4px_rgba(34,211,238,0.25)] active:scale-[0.95]"
                aria-label="Settings"
              >
                <Settings className="h-5 w-5" strokeWidth={2} />
              </button>
            </div>
          ) : (
            <span className="h-11 w-11 shrink-0" aria-hidden />
          )}
        </header>

        {loadError ? (
          <div
            className={`mb-6 px-4 py-4 text-sm text-rose-100 ${GLASS_CARD} border-rose-400/30 bg-rose-500/[0.12]`}
            role="alert"
          >
            <p className="font-medium">{loadError}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void load(false)}
                className="rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-lg transition-all duration-300 hover:bg-white/90 hover:scale-[1.03] active:scale-[0.97]"
              >
                Retry
              </button>
              <Link
                href="/login"
                className="rounded-xl border border-white/25 px-4 py-2.5 text-sm font-medium text-white transition-all duration-300 hover:bg-white/10 hover:scale-[1.02]"
              >
                Sign in
              </Link>
            </div>
          </div>
        ) : null}

        {!isStaffRoleUser && inboxUnread[0] ? (
          <Link
            href="/staff/notifications"
            className={`mb-5 block px-4 py-3 ${GLASS_CARD} border-amber-400/35 bg-amber-500/[0.12]`}
          >
            <p className="text-[10px] font-bold uppercase tracking-widest text-amber-200/90">Alert</p>
            <p className="mt-1 text-sm font-semibold text-white">{inboxUnread[0].title}</p>
            <p className="mt-0.5 text-xs text-white/70 line-clamp-2">{inboxUnread[0].message}</p>
            <p className="mt-2 text-[11px] font-medium text-cyan-200/90">View all notifications →</p>
          </Link>
        ) : null}

        {/* Spotlight task */}
        {!isStaffRoleUser &&
        spotlight &&
        (spotlight.status === "PENDING" || spotlight.status === "IN_PROGRESS") ? (
          <div
            className={`mb-6 p-5 ${GLASS_CARD} border-emerald-400/35 bg-gradient-to-br from-emerald-500/[0.18] to-cyan-600/[0.08] shadow-[0_0_48px_-12px_rgba(16,185,129,0.45),inset_0_1px_0_rgba(255,255,255,0.12)]`}
            role="region"
            aria-label="Assigned task"
          >
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-emerald-200/95">
              <Sparkles className="h-3.5 w-3.5" />
              Priority task
            </div>
            <h2 className="mt-2 text-lg font-semibold text-white">{spotlight.title}</h2>
            {spotlight.description ? (
              <p className="mt-1 text-sm text-white/65 line-clamp-2">{spotlight.description}</p>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-2">
              {spotlight.status === "PENDING" ? (
                <button
                  type="button"
                  disabled={startingTask}
                  onClick={() => void handleStartTask(spotlight)}
                  className="inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg transition-all duration-300 hover:brightness-110 hover:scale-[1.03] active:scale-[0.97] disabled:opacity-50 disabled:hover:scale-100"
                  style={{
                    background: `linear-gradient(90deg, var(--staff-brand, #10b981), var(--staff-brand-soft, #2dd4bf))`,
                    boxShadow: `0 10px 28px -8px color-mix(in srgb, var(--staff-brand, #10b981) 45%, transparent)`,
                  }}
                >
                  Start task
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <Link
                  href="/staff/tasks"
                  className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/[0.1] px-5 py-3 text-sm font-semibold backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition-all duration-300 hover:bg-white/[0.16] hover:scale-[1.03] active:scale-[0.97]"
                >
                  Continue
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>
        ) : null}

        {!isStaffRoleUser && perf ? (
          <section className="mb-6">
            <div className="flex items-center justify-between gap-2 mb-3 px-0.5">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/40">
                Performance
              </h2>
              <Link
                href="/staff/performance"
                className="text-[11px] font-semibold text-cyan-200/90 hover:text-cyan-100"
              >
                Details
              </Link>
            </div>
            <div className={`grid grid-cols-3 gap-2 p-4 ${GLASS_CARD}`}>
              <div className="text-center">
                <Trophy className="h-4 w-4 mx-auto text-violet-300 mb-1" />
                <p className="text-[10px] uppercase tracking-wide text-white/40">Rank</p>
                <p className="text-sm font-bold text-white mt-0.5">
                  {perf.ranking.place != null && perf.ranking.of > 0
                    ? `#${perf.ranking.place}`
                    : "—"}
                </p>
              </div>
              <div className="text-center border-x border-white/10">
                <p className="text-[10px] uppercase tracking-wide text-white/40">Today</p>
                <p className="text-sm font-bold text-white mt-0.5 tabular-nums">{fmtMoney(perf.today.amount)}</p>
              </div>
              <div className="text-center">
                <p className="text-[10px] uppercase tracking-wide text-white/40">Month</p>
                <p className="text-sm font-bold text-white mt-0.5 tabular-nums">{fmtMoney(perf.month.amount)}</p>
              </div>
            </div>
          </section>
        ) : null}

        {/* Dynamic feature grid (GET /api/staff/me/features) */}
        {hasFeatureGrid ? (
          <section className="mb-8" aria-label="Quick actions">
            <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/40 px-0.5">
              Quick actions
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {enabledMeFeatures.map((f, i) => (
                <FeatureCard
                  key={f.key}
                  title={f.label}
                  icon={f.icon}
                  route={f.route}
                  badge={f.badge}
                  enterIndex={i}
                />
              ))}
            </div>
          </section>
        ) : null}

        {/* Secondary row: Daily Sales, Manage Stock — horizontal full-width */}
        {secondaryShortcuts.length > 0 ? (
          <section className="mb-5 space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/40 px-0.5">
              Quick access
            </h2>
            {secondaryShortcuts.map(({ id, label, href, Icon }) => (
              <Link
                key={`sec-${id}-${href}`}
                href={href}
                className={`group flex items-center justify-between gap-4 px-5 py-4 ${GLASS_CARD} transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] hover:border-cyan-400/25 hover:shadow-[0_0_36px_-8px_rgba(34,211,238,0.25)]`}
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500/35 to-cyan-500/25 ring-1 ring-white/15">
                    <Icon className="h-5 w-5 text-white/95" strokeWidth={2} />
                  </div>
                  <span className="text-[15px] font-semibold text-white/95 truncate">{label}</span>
                </div>
                <ArrowRight className="h-5 w-5 shrink-0 text-white/50 transition-transform duration-300 group-hover:translate-x-1 group-hover:text-white/90" />
              </Link>
            ))}
          </section>
        ) : null}

        {!loadError && data && !hasAnyActions ? (
          <div className={`rounded-[22px] px-5 py-10 text-center ${GLASS_CARD} bg-white/[0.04]`}>
            <p className="text-sm text-white/50">
              No actions are enabled for your account yet. Ask your manager to grant the permissions you
              need.
            </p>
          </div>
        ) : null}
      </div>
      <StaffMobileFab posAllowed={showStartSale && !isStaffRoleUser} />
    </div>
  );
}
