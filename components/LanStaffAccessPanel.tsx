"use client";

import React, { memo, useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { Smartphone, Wifi, QrCode, Users, Power, PowerOff, Loader2 } from "lucide-react";
import {
  getLanCacheSnapshot,
  getLanCacheVersion,
  invalidateLanStaffAccessCache,
  isLanRequestInFlight,
  prefetchLanStaffAccess,
  subscribeLanCache,
  type LanStatus,
} from "@/lib/lan-staff-access-cache";

/** Subscribes to LAN cache; re-renders when background prefetch completes. */
export const LanStaffAccessContent = memo(function LanStaffAccessContent() {
  const cacheEpoch = useSyncExternalStore(subscribeLanCache, getLanCacheVersion, () => 0);
  void cacheEpoch;

  const snap = getLanCacheSnapshot();
  const status = snap?.data ?? null;
  const permissionDenied = snap?.permissionDenied ?? false;
  const fetchError = snap?.error ?? null;

  const [wifiInput, setWifiInput] = useState("");
  const wifiBootstrapped = useRef(false);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useLayoutEffect(() => {
    if (wifiBootstrapped.current) return;
    const n = getLanCacheSnapshot()?.data?.lanWifiName;
    if (n) setWifiInput(n);
    wifiBootstrapped.current = true;
  }, []);

  const applyWifiFromServer = useCallback(() => {
    const n = getLanCacheSnapshot()?.data?.lanWifiName;
    if (n != null) setWifiInput(n);
  }, []);

  const toggle = async (enabled: boolean) => {
    setSaving(true);
    setActionError(null);
    try {
      const res = await fetch("/api/lan/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          enabled,
          lanWifiName: wifiInput.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Update failed");
      invalidateLanStaffAccessCache();
      await prefetchLanStaffAccess(true);
      applyWifiFromServer();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Failed");
    } finally {
      setSaving(false);
    }
  };

  const onRetry = () => {
    setActionError(null);
    invalidateLanStaffAccessCache();
    prefetchLanStaffAccess(true).catch(() => {});
  };

  if (permissionDenied) {
    return (
      <p className="py-8 text-center text-sm text-slate-500">
        You don&apos;t have permission to manage staff access.
      </p>
    );
  }

  const pending = isLanRequestInFlight();
  const showSkeleton = !snap && pending;
  const showErrorOnly = snap && !snap.data && !snap.permissionDenied && snap.error;

  if (showErrorOnly) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-rose-600 text-center py-4">{snap!.error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="w-full min-h-[44px] rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700"
        >
          Retry
        </button>
      </div>
    );
  }

  if (showSkeleton) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 h-24" />
        <div className="h-10 rounded-lg bg-slate-200" />
        <div className="flex flex-col gap-4 md:grid md:grid-cols-2 md:gap-4">
          <div className="rounded-xl border border-slate-200 bg-slate-100 p-4 space-y-2">
            <div className="h-3 w-24 bg-slate-200 rounded" />
            <div className="h-4 w-full bg-slate-200 rounded" />
            <div className="h-4 w-[85%] max-w-xs bg-slate-200 rounded" />
            <p className="text-xs text-slate-500 pt-2">Loading connection…</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-100 p-4 flex flex-col items-center">
            <div className="h-36 w-36 rounded-lg bg-slate-200" />
            <p className="text-xs text-slate-500 mt-3">Loading QR…</p>
          </div>
        </div>
      </div>
    );
  }

  if (!status) {
    return null;
  }

  return (
    <LanStaffAccessBody
      status={status}
      wifiInput={wifiInput}
      setWifiInput={setWifiInput}
      saving={saving}
      fetchError={fetchError}
      actionError={actionError}
      pending={pending}
      onToggle={toggle}
    />
  );
});

const LanStaffAccessBody = memo(function LanStaffAccessBody({
  status,
  wifiInput,
  setWifiInput,
  saving,
  fetchError,
  actionError,
  pending,
  onToggle,
}: {
  status: LanStatus;
  wifiInput: string;
  setWifiInput: (v: string) => void;
  saving: boolean;
  fetchError: string | null;
  actionError: string | null;
  pending: boolean;
  onToggle: (enabled: boolean) => void;
}) {
  return (
    <div className="space-y-4">
      {pending && !saving && (
        <div className="flex justify-end items-center gap-1 text-xs text-slate-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          <span>Syncing…</span>
        </div>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
        <div className="flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
            <Smartphone className="h-5 w-5" strokeWidth={2} />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-900">Same Wi‑Fi network</p>
            <p className="text-xs text-slate-600 mt-0.5">
              Let staff open POS on their phones on your shop network. No internet required.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2 w-full sm:flex-row sm:flex-wrap">
          {!status.lanStaffAccess ? (
            <button
              type="button"
              onClick={() => onToggle(true)}
              disabled={saving}
              className="inline-flex w-full min-h-[44px] sm:w-auto items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Power className="h-4 w-4" />
              Enable staff access
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onToggle(false)}
              disabled={saving}
              className="inline-flex w-full min-h-[44px] sm:w-auto items-center justify-center gap-2 rounded-lg border border-rose-300 bg-white px-4 py-2.5 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
            >
              <PowerOff className="h-4 w-4" />
              Disable staff access
            </button>
          )}
        </div>
      </div>

      <div className="space-y-3">
        <label className="block text-xs font-medium text-slate-600">
          Wi‑Fi name
          <input
            type="text"
            value={wifiInput}
            onChange={(e) => setWifiInput(e.target.value)}
            placeholder="e.g. ShopWiFi"
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        {status.lanStaffAccess && (
          <button
            type="button"
            onClick={() => onToggle(true)}
            disabled={saving}
            className="text-xs font-medium text-indigo-600 hover:underline"
          >
            Save Wi‑Fi name
          </button>
        )}
      </div>

      {(fetchError || actionError) && (
        <p className="text-sm text-rose-600">{actionError || fetchError}</p>
      )}

      {status.lanStaffAccess && (
        <div className="flex flex-col gap-4 md:grid md:grid-cols-2 md:gap-4">
          <div className="order-2 md:order-1 rounded-xl border border-slate-200 bg-slate-50/80 p-4 w-full min-w-0">
            <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500">
              <Wifi className="h-4 w-4" />
              Connection
            </p>
            <p className="mt-2 text-sm text-slate-700">
              <span className="font-medium">Network:</span>{" "}
              {status.lanWifiName || "— (enter name above)"}
            </p>
            <p className="mt-1 text-sm text-slate-700">
              <span className="font-medium">Local IP:</span>{" "}
              <span className="font-mono break-all">
                {status.localIp}:{status.port}
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-500">Example format: 192.168.1.21:3000</p>
            <p className="mt-3 text-xs font-medium uppercase tracking-wide text-slate-500">Login URL</p>
            <p className="mt-1 break-all font-mono text-sm text-indigo-700">{status.connectionUrl}</p>
            <p className="mt-2 text-xs text-slate-500 hidden md:block">
              Staff open this URL on their phone browser, then sign in with a staff account.
            </p>
          </div>
          <div className="order-1 md:order-2 rounded-xl border border-slate-200 bg-slate-50/80 p-4 flex flex-col items-center text-center w-full">
            <p className="flex items-center justify-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500">
              <QrCode className="h-4 w-4" />
              QR code
            </p>
            {status.qrDataUrl ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={status.qrDataUrl}
                  alt="QR code for staff login URL"
                  className="mt-3 h-36 w-36 max-w-[min(100%,9rem)] rounded-lg border border-slate-100 bg-white md:h-44 md:w-44 md:max-w-none"
                />
                <p className="mt-3 text-sm text-slate-600 max-w-xs md:hidden">
                  Scan with the phone camera to open the login page. Staff sign in with a staff account.
                </p>
                <p className="mt-2 text-xs text-slate-500 hidden md:block">
                  Staff open this URL on their phone browser, then sign in with a staff account.
                </p>
              </>
            ) : (
              <p className="mt-3 text-sm text-slate-500">QR unavailable</p>
            )}
          </div>
        </div>
      )}

      {status.lanStaffAccess && (
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-sm">
          <span className="flex items-center gap-2 text-slate-700">
            <Users className="h-4 w-4 text-slate-500" />
            <strong>{status.connectedDevices}</strong> connected device
            {status.connectedDevices !== 1 ? "s" : ""}
          </span>
          {status.activeStaff.length > 0 && (
            <ul className="flex flex-wrap gap-2 text-xs text-slate-600">
              {status.activeStaff.map((s, i) => (
                <li key={`${s.ip}-${s.username}-${i}`} className="rounded-full bg-white px-2 py-0.5 border border-slate-200">
                  {s.name || s.username} ({s.role})
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
});
