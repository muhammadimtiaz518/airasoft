"use client";

/**
 * License gate: shop subscription + shop license for all non–super-admin users (including staff).
 * Staff never enter a license key — only the shop’s license/subscription applies.
 * Desktop Electron path still uses /api/license/status (device-bound file).
 */

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AirasoftLogo } from "@/components/AirasoftLogo";

type GateState =
  | "checking"
  | "allowed"
  | "redirect_activate"
  | "expired"
  | "tampered"
  | "invalid"
  | "device_mismatch"
  | "clock_rollback"
  | "shop_inactive";

const OWNER_ROLES = ["OWNER", "SHOP_ADMIN"];

function isOwnerRole(role: string) {
  return OWNER_ROLES.includes(role);
}

function normalizePath(p: string): string {
  if (!p) return "";
  if (p.length > 1 && p.endsWith("/")) return p.slice(0, -1);
  return p;
}

/** "/" allowed for health / smoke test; remove when re-enabling full license flow on home */
const LICENSE_PUBLIC_PATHS = new Set(["/", "/login", "/register", "/activate", "/admin/login"]);

export function LicenseGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [state, setState] = useState<GateState>("checking");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw =
      pathname && pathname.length > 0 ? pathname : typeof window !== "undefined" ? window.location.pathname : "/";
    const path = normalizePath(raw) || "/";
    if (LICENSE_PUBLIC_PATHS.has(path)) {
      setState("allowed");
      return;
    }
    if (path.startsWith("/print/")) {
      setState("allowed");
      return;
    }

    let cancelled = false;

    (async () => {
      const meRes = await fetch("/api/auth/me", { credentials: "include" });
      if (!meRes.ok) {
        if (!cancelled) router.replace("/login");
        return;
      }
      const meData = await meRes.json().catch(() => ({}));
      if (cancelled) return;

      const role = meData.role ?? "";
      if (role === "SUPER_ADMIN" || role === "ADMIN") {
        setState("allowed");
        return;
      }

      const licenseRes = await fetch("/api/license/status", { credentials: "include" });
      const licData = await licenseRes.json().catch(() => ({}));
      if (cancelled) return;

      if (licData.required === true) {
        if (licData.activated === true) {
          setState("allowed");
          return;
        }
        const err = licData.error ?? "missing";
        if (err === "expired") setState("expired");
        else if (err === "tampered") setState("tampered");
        else if (err === "invalid") setState("invalid");
        else if (err === "device_mismatch") setState("device_mismatch");
        else if (err === "clock_rollback") setState("clock_rollback");
        else setState("redirect_activate");
        return;
      }

      const [shopRes, subRes] = await Promise.all([
        fetch("/api/shop/license-status", { credentials: "include" }),
        fetch("/api/subscription/status", { credentials: "include" }),
      ]);
      if (cancelled) return;

      if (shopRes.status === 401 || subRes.status === 401) {
        router.replace("/login");
        return;
      }

      const shopData = await shopRes.json().catch(() => ({}));
      const subData = await subRes.json().catch(() => ({}));
      if (cancelled) return;

      const shopOk = shopData.valid === true;
      const subOk = subData.valid === true;
      const owner = isOwnerRole(role);

      if (shopOk && subOk) {
        setState("allowed");
        return;
      }

      if (!subOk) {
        setState("expired");
        return;
      }

      if (!shopOk) {
        if (owner && (shopData.reason === "no_license" || shopData.reason === "not_activated")) {
          setState("redirect_activate");
          return;
        }
        if (shopData.reason === "expired") {
          setState("expired");
          return;
        }
        setState(owner ? "redirect_activate" : "shop_inactive");
        return;
      }

      setState("allowed");
    })().catch(() => {
      if (!cancelled) setState("allowed");
    });

    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  useEffect(() => {
    if (state !== "redirect_activate") return;
    router.replace("/activate");
  }, [state, router]);

  if (state === "checking" || state === "redirect_activate") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-100">
        <div className="animate-pulse text-slate-500">Loading…</div>
      </div>
    );
  }

  if (state === "expired") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-100 p-6">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-sm p-8 text-center">
          <div className="flex justify-center mb-4">
            <AirasoftLogo size={48} />
          </div>
          <h1 className="text-lg font-semibold text-slate-900 mb-2">Subscription or license expired</h1>
          <p className="text-slate-600">
            This shop&apos;s subscription or license is no longer active. Please contact the shop owner or administrator.
          </p>
        </div>
      </div>
    );
  }

  if (state === "shop_inactive") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-100 p-6">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-sm p-8 text-center">
          <div className="flex justify-center mb-4">
            <AirasoftLogo size={48} />
          </div>
          <h1 className="text-lg font-semibold text-slate-900 mb-2">Shop not activated</h1>
          <p className="text-slate-600">
            This shop&apos;s license is not active. Only the shop owner can complete activation — please contact them.
          </p>
        </div>
      </div>
    );
  }

  if (state === "device_mismatch") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-100 p-6">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-sm p-8 text-center">
          <div className="flex justify-center mb-4">
            <AirasoftLogo size={48} />
          </div>
          <h1 className="text-lg font-semibold text-slate-900 mb-2">License Already in Use</h1>
          <p className="text-slate-600">
            This license is already activated on another device. Please purchase a new license.
          </p>
        </div>
      </div>
    );
  }

  if (state === "clock_rollback") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-100 p-6">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-sm p-8 text-center">
          <div className="flex justify-center mb-4">
            <AirasoftLogo size={48} />
          </div>
          <h1 className="text-lg font-semibold text-slate-900 mb-2">Time Check Failed</h1>
          <p className="text-slate-600">
            System time appears to have been set back. Please correct the date and time, then restart the application.
          </p>
        </div>
      </div>
    );
  }

  if (state === "tampered" || state === "invalid") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-100 p-6">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-sm p-8 text-center">
          <div className="flex justify-center mb-4">
            <AirasoftLogo size={48} />
          </div>
          <h1 className="text-lg font-semibold text-slate-900 mb-2">License Verification Failed</h1>
          <p className="text-slate-600">License verification failed on this device.</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
