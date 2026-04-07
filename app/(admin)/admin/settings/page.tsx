"use client";

import React, { useState } from "react";

const CONFIRM_MESSAGE =
  "Repairing the license system may overwrite corrupted license files. Continue?";

export default function AdminSettingsPage() {
  const [repairing, setRepairing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleRepairClick = () => setConfirmOpen(true);

  const handleRepairConfirm = async () => {
    setConfirmOpen(false);
    setRepairing(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/repair-license", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ type: "error", text: data.error ?? "Repair failed." });
        return;
      }
      const detail =
        data.statusUpdates != null
          ? ` ${data.statusUpdates} license(s) updated.`
          : "";
      setMessage({
        type: "success",
        text: `License system repaired successfully.${detail}`,
      });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Repair failed.",
      });
    } finally {
      setRepairing(false);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold text-slate-900">System Settings</h2>
      <p className="text-slate-600">
        Global platform configuration. Use the Shops page to manage per-shop settings.
      </p>

      {/* System Recovery */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-sm p-6">
        <h3 className="text-base font-semibold text-slate-900 mb-1">System Recovery</h3>
        <p className="text-sm text-slate-600 mb-4">
          Verify license integrity, recalculate expiry status, and reconnect licenses with shop
          records. Use this if license verification fails or data is out of sync.
        </p>
        {message && (
          <div
            className={`mb-4 rounded-lg px-4 py-3 text-sm ${
              message.type === "success" ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"
            }`}
          >
            {message.text}
          </div>
        )}
        <button
          type="button"
          onClick={handleRepairClick}
          disabled={repairing}
          className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {repairing ? "Repairing…" : "Repair License System"}
        </button>
      </section>

      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-lg max-w-md w-full p-6">
            <h3 className="text-lg font-medium text-slate-900 mb-2">Confirm repair</h3>
            <p className="text-sm text-slate-600 mb-6">{CONFIRM_MESSAGE}</p>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRepairConfirm}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-500"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
