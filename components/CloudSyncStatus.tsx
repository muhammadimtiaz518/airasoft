"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";

type Status = "online" | "offline" | "syncing";

function readBrowserOnline(): boolean {
  if (typeof window === "undefined") return true;
  const fromDesktop = window.airasoftDesktop?.isOnline;
  if (typeof fromDesktop === "function") return fromDesktop();
  return navigator.onLine;
}

export default function CloudSyncStatus() {
  const [status, setStatus] = useState<Status>("offline");
  const [reason, setReason] = useState<string | null>(null);
  const [browserOnline, setBrowserOnline] = useState(true);
  const syncingRef = useRef(false);

  const checkStatus = useCallback(async () => {
    if (!readBrowserOnline()) {
      setStatus("offline");
      setReason("no_network");
      return;
    }
    try {
      const res = await fetch("/api/cloud/status", { credentials: "include" });
      const data = await res.json();
      if (data.reason === "local_only") {
        setStatus("offline");
        setReason("local_only");
        return;
      }
      setStatus(data.status === "online" ? "online" : "offline");
      setReason(data.reason ?? null);
    } catch {
      setStatus("offline");
      setReason(null);
    }
  }, []);

  useEffect(() => {
    const onConnChange = () => {
      const on = readBrowserOnline();
      setBrowserOnline(on);
      if (!on) {
        setStatus("offline");
        setReason("no_network");
        syncingRef.current = false;
      } else {
        void checkStatus();
      }
    };
    onConnChange();
    window.addEventListener("online", onConnChange);
    window.addEventListener("offline", onConnChange);
    return () => {
      window.removeEventListener("online", onConnChange);
      window.removeEventListener("offline", onConnChange);
    };
  }, [checkStatus]);

  const doSync = useCallback(async () => {
    if (!readBrowserOnline()) return;
    if (reason === "not_configured" || reason === "local_only") return;
    if (syncingRef.current) return;
    syncingRef.current = true;
    setStatus("syncing");
    try {
      const res = await fetch("/api/cloud/push", {
        method: "POST",
        credentials: "include",
      });
      if (res.ok) {
        setStatus("online");
        setReason(null);
      } else {
        if (res.status === 503) setReason("not_configured");
        await checkStatus();
      }
    } catch {
      setStatus("offline");
      await checkStatus();
    } finally {
      syncingRef.current = false;
    }
  }, [reason, checkStatus]);

  useEffect(() => {
    if (!browserOnline) return;
    if (reason === "not_configured" || reason === "local_only") return;
    const interval = setInterval(doSync, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [browserOnline, reason, doSync]);

  const syncing = status === "syncing";
  const displayStatus = syncing ? "syncing" : status;
  const label =
    !browserOnline
      ? "Local mode"
      : reason === "local_only"
        ? "Local only"
        : displayStatus === "online"
          ? "Online"
          : displayStatus === "syncing"
            ? "Syncing"
            : "Offline";

  const color =
    !browserOnline
      ? "text-slate-500"
      : displayStatus === "online"
        ? "text-emerald-600"
        : displayStatus === "syncing"
          ? "text-amber-600"
          : "text-slate-400";

  return (
    <div
      className={`flex items-center gap-1.5 text-xs font-medium ${color}`}
      title={
        !browserOnline
          ? "No network — working locally; cloud sync paused until you are online"
          : `Cloud Sync: ${label}`
      }
    >
      <span
        className={`inline-block w-2 h-2 rounded-full ${
          !browserOnline
            ? "bg-slate-400"
            : displayStatus === "online"
              ? "bg-emerald-500"
              : displayStatus === "syncing"
                ? "bg-amber-500 animate-pulse"
                : "bg-slate-400"
        }`}
      />
      {label}
    </div>
  );
}
