"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

const DISMISSED_KEY = "airasoft-update-dismissed";

type CheckInfo = {
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  releaseNotes: string[];
};

export function UpdateBanner() {
  const [check, setCheck] = useState<CheckInfo | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const fetchCheck = useCallback(async () => {
    try {
      const res = await fetch("/api/system/version/check", { credentials: "include" });
      if (!res.ok) return;
      const data = await res.json();
      setCheck(data);
      if (data.updateAvailable && typeof window !== "undefined") {
        const stored = localStorage.getItem(DISMISSED_KEY);
        if (stored) {
          try {
            const { version } = JSON.parse(stored);
            if (version === data.latestVersion) setDismissed(true);
          } catch {
            // ignore
          }
        }
      }
    } catch {
      setCheck(null);
    }
  }, []);

  useEffect(() => {
    fetchCheck();
  }, [fetchCheck]);

  const handleRemindLater = useCallback(() => {
    if (check?.latestVersion && typeof window !== "undefined") {
      localStorage.setItem(
        DISMISSED_KEY,
        JSON.stringify({ version: check.latestVersion, at: new Date().toISOString() })
      );
      setDismissed(true);
    }
  }, [check?.latestVersion]);

  const handleUpdateNow = useCallback(async () => {
    setUpdateError(null);
    setUpdating(true);
    try {
      if ("caches" in window && typeof caches.keys === "function") {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      window.location.reload();
    } catch (e) {
      setUpdateError(e instanceof Error ? e.message : "Update failed");
      setUpdating(false);
    }
  }, []);

  if (!check?.updateAvailable || dismissed) return null;

  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h3 className="font-semibold text-amber-900">New Update Available</h3>
          <p className="text-sm text-amber-800 mt-0.5">Version {check.latestVersion}</p>
          {check.releaseNotes.length > 0 && (
            <ul className="mt-2 text-sm text-amber-800 list-disc list-inside space-y-0.5">
              {check.releaseNotes.map((note, i) => (
                <li key={i}>{note}</li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {updateError && (
            <span className="text-sm text-rose-600 mr-2">
              Update Failed · <button type="button" onClick={handleUpdateNow} className="underline font-medium">Retry</button>
            </span>
          )}
          <button
            type="button"
            onClick={handleRemindLater}
            className="px-3 py-1.5 rounded-lg border border-amber-300 text-amber-800 text-sm font-medium hover:bg-amber-100"
          >
            Remind Later
          </button>
          <button
            type="button"
            onClick={handleUpdateNow}
            disabled={updating}
            className="px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 disabled:opacity-50"
          >
            {updating ? "Updating…" : "Update Now"}
          </button>
        </div>
      </div>
    </div>
  );
}
