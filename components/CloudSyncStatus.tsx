"use client";

import React, { useState, useEffect, useRef } from "react";

type Status = "online" | "offline" | "syncing";

export default function CloudSyncStatus() {
  const [status, setStatus] = useState<Status>("offline");
  const [reason, setReason] = useState<string | null>(null);
  const syncingRef = useRef(false);

  const checkStatus = async () => {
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
  };

  const doSync = async () => {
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
  };

  useEffect(() => {
    checkStatus();
  }, []);

  useEffect(() => {
    if (reason === "not_configured" || reason === "local_only") return;
    const interval = setInterval(doSync, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [reason]);

  const syncing = status === "syncing";
  const displayStatus = syncing ? "syncing" : status;
  const label =
    reason === "local_only"
      ? "Local only"
      : displayStatus === "online"
        ? "Online"
        : displayStatus === "syncing"
          ? "Syncing"
          : "Offline";

  const color =
    displayStatus === "online"
      ? "text-emerald-600"
      : displayStatus === "syncing"
      ? "text-amber-600"
      : "text-slate-400";

  return (
    <div
      className={`flex items-center gap-1.5 text-xs font-medium ${color}`}
      title={`Cloud Sync: ${label}`}
    >
      <span
        className={`inline-block w-2 h-2 rounded-full ${
          displayStatus === "online"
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
