"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { AirasoftLogo } from "@/components/AirasoftLogo";
import { dashboardPathForRole } from "@/lib/post-login-redirect";

const inputBase =
  "w-full px-4 py-3 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-300 focus:border-slate-400";

function getWebDeviceId(): string {
  if (typeof navigator === "undefined") return "web-unknown";
  const s = [
    navigator.userAgent,
    navigator.language,
    typeof screen !== "undefined" ? `${screen.width}x${screen.height}` : "",
    new Date().getTimezoneOffset(),
  ].join("|");
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h << 5) - h + s.charCodeAt(i);
  return "web-" + Math.abs(h).toString(36) + "-" + s.length;
}

async function replaceWithRoleHome(router: ReturnType<typeof useRouter>) {
  try {
    const meRes = await fetch("/api/auth/me", { credentials: "include", cache: "no-store" });
    const me = await meRes.json().catch(() => null);
    const role = me && typeof me === "object" && typeof me.role === "string" ? me.role : "";
    router.replace(role ? dashboardPathForRole(role) : "/dashboard");
  } catch {
    router.replace("/dashboard");
  }
}

export default function ActivatePage() {
  const router = useRouter();
  const [licenseKey, setLicenseKey] = useState("");
  const [status, setStatus] = useState<"idle" | "checking" | "required" | "activated" | "not_required">("checking");
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [activating, setActivating] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [statusRes, deviceRes] = await Promise.all([
          fetch("/api/license/status", { credentials: "include" }),
          fetch("/api/license/device-id", { credentials: "include" }),
        ]);
        if (cancelled) return;
        const statusData = await statusRes.json().catch(() => ({}));
        const deviceData = await deviceRes.json().catch(() => ({}));
        if (statusData.required === true) {
          if (statusData.activated === true) {
            setStatus("activated");
            router.replace("/login");
            return;
          }
          setStatus("required");
          setDeviceId(deviceData.deviceId ?? (typeof navigator !== "undefined" ? getWebDeviceId() : null));
          return;
        }
        // Web: check shop license status
        const shopRes = await fetch("/api/shop/license-status", { credentials: "include" });
        const shopData = await shopRes.json().catch(() => ({}));
        if (cancelled) return;
        if (shopData.valid === true) {
          setStatus("activated");
          void replaceWithRoleHome(router);
          return;
        }
        setStatus("required");
        setDeviceId(typeof navigator !== "undefined" ? getWebDeviceId() : null);
      } catch {
        if (cancelled) return;
        setStatus("required");
        if (typeof navigator !== "undefined") setDeviceId(getWebDeviceId());
      }
    })();
    return () => { cancelled = true; };
  }, [router]);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    const key = licenseKey.trim().toUpperCase().replace(/\s/g, "");
    if (!key || !key.startsWith("AIR-")) {
      setMessage({ type: "error", text: "Please enter a valid license key (format: AIR-XXXX-XXXX-XXXX)." });
      return;
    }
    if (!deviceId || deviceId.length < 8) {
      setMessage({ type: "error", text: "Device ID not available. Please refresh and try again." });
      return;
    }
    setActivating(true);
    setMessage(null);
    try {
      // Verify license from local database (desktop SQLite / shop side)
      const activateRes = await fetch("/api/license/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ licenseKey: key, deviceId }),
      });
      const activateData = await activateRes.json().catch(() => ({}));
      if (!activateRes.ok) {
        setMessage({
          type: "error",
          text: activateData.error ?? "Activation failed. Please check the key and try again.",
        });
        setActivating(false);
        return;
      }
      // Desktop only: persist to license.dat; web skips (save returns 400 when not desktop)
      const saveRes = await fetch("/api/license/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          licenseKey: key,
          deviceId,
          expiryDate: activateData.expiryDate ?? null,
          shopId: activateData.shopId,
          shopName: activateData.shopName,
          planId: activateData.planId,
          planName: activateData.planName,
          activationDate: activateData.activationDate,
        }),
      });
      if (!saveRes.ok && saveRes.status !== 400) {
        const saveData = await saveRes.json().catch(() => ({}));
        setMessage({ type: "error", text: saveData.error ?? "Could not save activation locally." });
        setActivating(false);
        return;
      }
      setMessage({ type: "success", text: "Activation successful. Redirecting…" });
      setTimeout(() => void replaceWithRoleHome(router), 1500);
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Activation failed. Please try again.",
      });
      setActivating(false);
    }
  };

  if (status === "checking") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-100 p-6">
        <div className="animate-pulse text-slate-500">Checking license…</div>
      </div>
    );
  }

  if (status === "not_required" || status === "activated") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-100 p-6">
        <div className="text-slate-600">Redirecting…</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-100 p-6">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-sm p-8">
        <div className="flex justify-center mb-6">
          <AirasoftLogo className="h-10" />
        </div>
        <h1 className="text-xl font-semibold text-slate-900 text-center mb-1">
          Activate Airasoft POS
        </h1>
        <p className="text-sm text-slate-600 text-center mb-6">
          Enter your license key to activate this device. The key is locked to this device after activation.
        </p>
        <form onSubmit={handleActivate} className="space-y-4">
          <div>
            <label htmlFor="licenseKey" className="block text-sm font-medium text-slate-700 mb-1.5">
              Enter License Key:
            </label>
            <input
              id="licenseKey"
              type="text"
              value={licenseKey}
              onChange={(e) => setLicenseKey(e.target.value)}
              placeholder="AIR-XXXX-XXXX-XXXX"
              className={inputBase}
              disabled={activating}
              autoComplete="off"
            />
          </div>
          {message && (
            <div
              className={`rounded-lg px-4 py-3 text-sm ${
                message.type === "error"
                  ? "bg-rose-50 text-rose-700"
                  : "bg-emerald-50 text-emerald-700"
              }`}
            >
              {message.text}
            </div>
          )}
          <button
            type="submit"
            disabled={activating || !licenseKey.trim()}
            className="w-full py-3 px-4 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 disabled:pointer-events-none"
          >
            {activating ? "Activating…" : "Activate"}
          </button>
        </form>
        <p className="mt-6 text-xs text-slate-500 text-center">
          Contact your administrator if you do not have a license key or if activation fails.
        </p>
      </div>
    </div>
  );
}
