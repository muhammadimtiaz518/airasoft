"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { User, Lock, Store, ShieldCheck, BarChart3, Monitor } from "lucide-react";
import { AirasoftLogo } from "@/components/AirasoftLogo";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";
import { resolvePostLoginPath } from "@/lib/post-login-redirect";
import {
  getOrCreateStaffTrackingDeviceId,
  getStaffTrackingDeviceLabel,
} from "@/lib/staff-client-device-id";

function BrandIllustration() {
  return (
    <div className="relative mt-10 w-full max-w-md mx-auto lg:mx-0" aria-hidden>
      <div className="absolute -inset-8 rounded-[2rem] bg-gradient-to-tr from-cyan-500/20 via-violet-500/15 to-fuchsia-500/10 blur-2xl" />
      <svg
        viewBox="0 0 400 280"
        className="relative w-full h-auto drop-shadow-[0_0_40px_rgba(99,102,241,0.25)]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect x="48" y="40" width="200" height="200" rx="16" className="fill-slate-900/80 stroke-white/10" strokeWidth="1" />
        <rect x="68" y="64" width="160" height="100" rx="8" className="fill-indigo-500/15 stroke-cyan-400/30" strokeWidth="1" />
        <rect x="80" y="80" width="40" height="28" rx="4" className="fill-emerald-400/40" />
        <rect x="128" y="80" width="40" height="28" rx="4" className="fill-cyan-400/35" />
        <rect x="176" y="80" width="40" height="28" rx="4" className="fill-violet-400/35" />
        <path d="M80 130 L200 130" className="stroke-white/15" strokeWidth="2" strokeLinecap="round" />
        <rect x="80" y="144" width="136" height="8" rx="2" className="fill-white/10" />
        <rect x="80" y="160" width="100" height="8" rx="2" className="fill-white/8" />
        <rect x="68" y="176" width="160" height="48" rx="8" className="fill-slate-800/90 stroke-white/10" strokeWidth="1" />
        <circle cx="96" cy="200" r="6" className="fill-emerald-400/70" />
        <rect x="112" y="194" width="100" height="12" rx="3" className="fill-white/12" />
        <rect x="260" y="72" width="92" height="168" rx="12" className="fill-slate-900/90 stroke-cyan-500/25" strokeWidth="1" />
        <rect x="272" y="88" width="68" height="48" rx="6" className="fill-indigo-500/20" />
        <path d="M286 148 L326 148 M286 162 L318 162 M286 176 L322 176" className="stroke-white/20" strokeWidth="2" strokeLinecap="round" />
        <rect x="272" y="196" width="68" height="32" rx="6" className="fill-emerald-500/15 stroke-emerald-400/30" strokeWidth="1" />
        <path
          d="M280 218 L292 206 L304 214 L316 198 L332 210"
          className="stroke-cyan-400/60"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="absolute bottom-4 right-8 flex gap-3 text-white/40">
        <BarChart3 className="w-5 h-5" strokeWidth={1.5} />
        <Monitor className="w-5 h-5" strokeWidth={1.5} />
      </div>
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const identifierRef = useRef<HTMLInputElement>(null);
  const [identifier, setIdentifier] = useState("");
  const [staffUsername, setStaffUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      localStorage.removeItem("server_url");
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    identifierRef.current?.focus();
  }, []);

  const loginType = useMemo<"admin" | "shop" | null>(() => {
    const value = identifier.trim();
    if (!value) return null;
    if (value === "admin") return "admin";
    const upper = value.toUpperCase();
    if (upper.startsWith("SHOP") || /^[0-9]+$/.test(upper)) return "shop";
    return null;
  }, [identifier]);

  const redirectAfterLoginFromMe = async (loginJson: {
    shopStatus?: string;
    requiresActivation?: boolean;
  }) => {
    const meRes = await fetch("/api/auth/me", {
      credentials: "include",
      cache: "no-store",
    });
    const me = await meRes.json().catch(() => null);
    if (!meRes.ok || !me || typeof me !== "object" || typeof me.role !== "string") {
      setError("Signed in but could not load your account. Try again.");
      return false;
    }

    const pathname =
      typeof window !== "undefined" ? window.location.pathname : "/login";
    const nextPath = resolvePostLoginPath({
      pathname,
      role: me.role,
      requiresActivation: loginJson.requiresActivation === true,
      shopStatus: String(loginJson.shopStatus ?? "ACTIVE"),
    });

    if (nextPath != null) {
      router.replace(nextPath);
    }
    return true;
  };

  const runShopLogin = async (body: { identifier: string; password: string; username?: string }) => {
    const res = await fetch("/api/shop/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...body,
        deviceId: getOrCreateStaffTrackingDeviceId(),
        deviceLabel: getStaffTrackingDeviceLabel(),
      }),
      credentials: "include",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(typeof data.error === "string" ? data.error : "Login failed");
      return false;
    }
    return redirectAfterLoginFromMe({
      shopStatus: data.shopStatus,
      requiresActivation: data.requiresActivation === true,
    });
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const u = staffUsername.trim();
      const ok = await runShopLogin({
        identifier: identifier.trim(),
        password,
        ...(u ? { username: u } : {}),
      });
      if (!ok) return;
    } catch {
      setError("Login failed");
    } finally {
      setLoading(false);
    }
  };

  const identifierRing =
    loginType === "admin"
      ? "ring-blue-400/35 focus-within:ring-blue-400/55"
      : loginType === "shop"
        ? "ring-emerald-400/30 focus-within:ring-emerald-400/50"
        : "ring-white/10 focus-within:ring-white/20";

  const year = new Date().getFullYear();

  return (
    <main className="min-h-[100dvh] flex flex-col relative overflow-hidden bg-slate-950 text-white">
      {/* Background */}
      <div className="pointer-events-none fixed inset-0 -z-10 bg-gradient-to-br from-slate-950 via-indigo-950/95 to-violet-950/90" aria-hidden />
      <div
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_100%_80%_at_0%_0%,rgba(59,130,246,0.22),transparent_55%)]"
        aria-hidden
      />
      <div
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_80%_60%_at_100%_100%,rgba(139,92,246,0.18),transparent_50%)]"
        aria-hidden
      />
      <div
        className="pointer-events-none fixed top-1/4 left-1/4 h-96 w-96 -translate-x-1/2 rounded-full bg-blue-600/20 blur-[100px]"
        aria-hidden
      />
      <div
        className="pointer-events-none fixed bottom-0 right-0 h-[28rem] w-[28rem] translate-x-1/4 translate-y-1/4 rounded-full bg-purple-600/15 blur-[110px]"
        aria-hidden
      />

      <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[1fr_min(32rem,100%)] lg:min-h-0">
        {/* Left — branding */}
        <section className="relative flex flex-col justify-center px-6 pt-10 pb-8 lg:px-12 lg:py-16 xl:px-20 border-b border-white/[0.06] lg:border-b-0 lg:border-r">
          <div className="max-w-xl mx-auto lg:mx-0 w-full">
            <div className="flex items-center gap-4">
              <div className="rounded-2xl bg-white/[0.08] p-3 ring-1 ring-white/10 shadow-lg shadow-indigo-500/10">
                <AirasoftLogo size={52} variant="dark" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                  Airasoft POS
                </h1>
                <p className="text-sm text-indigo-200/70 mt-0.5">Retail, refined.</p>
              </div>
            </div>
            <p className="mt-6 text-lg sm:text-xl text-slate-300/90 font-light leading-relaxed max-w-md">
              Powerful Retail Management Software
            </p>
            <p className="mt-3 text-sm text-slate-400/80 max-w-sm leading-relaxed">
              Point of sale, inventory, and analytics—built for serious operators.
            </p>
            <BrandIllustration />
          </div>
        </section>

        {/* Right — login */}
        <section className="flex flex-1 flex-col justify-center px-5 py-10 sm:px-8 lg:px-12 xl:px-16">
          <div className="w-full max-w-md mx-auto">
            <div
              className="rounded-xl border border-white/[0.12] bg-white/[0.06] p-7 sm:p-8 shadow-[0_24px_80px_-20px_rgba(0,0,0,0.65)] backdrop-blur-xl"
              style={{ WebkitBackdropFilter: "blur(24px)" }}
            >
              <h2 className="text-xl font-semibold text-white tracking-tight text-center sm:text-left">
                Log in to Your Account
              </h2>
              <p className="mt-1.5 text-sm text-slate-400 text-center sm:text-left">
                Enter your shop ID or username and password
              </p>

              <form onSubmit={handleLogin} className="mt-8 space-y-5">
                {error ? (
                  <div
                    role="alert"
                    className="rounded-xl px-4 py-3 text-sm bg-red-500/10 text-red-200 border border-red-500/25"
                  >
                    {error}
                  </div>
                ) : null}

                <div className="space-y-2">
                  <label htmlFor="login-identifier" className="sr-only">
                    Username or Shop ID
                  </label>
                  <div
                    className={`flex items-center gap-3 rounded-xl bg-slate-950/50 px-3.5 py-0.5 ring-1 ring-inset transition-shadow focus-within:ring-2 ${identifierRing}`}
                  >
                    <span className="text-slate-500 shrink-0" aria-hidden>
                      {loginType === "shop" ? (
                        <Store className="w-5 h-5" strokeWidth={1.75} />
                      ) : loginType === "admin" ? (
                        <ShieldCheck className="w-5 h-5" strokeWidth={1.75} />
                      ) : (
                        <User className="w-5 h-5" strokeWidth={1.75} />
                      )}
                    </span>
                    <input
                      ref={identifierRef}
                      type="text"
                      id="login-identifier"
                      name="identifier"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="Username or Shop ID"
                      required
                      inputMode="text"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="next"
                      aria-label="Username or Shop ID"
                      className="min-h-[48px] flex-1 bg-transparent py-3 text-[15px] text-white placeholder:text-slate-500 outline-none border-0"
                    />
                  </div>
                  <div
                    className={`overflow-hidden transition-all duration-200 ease-out ${
                      loginType ? "max-h-8 opacity-100" : "max-h-0 opacity-0 pointer-events-none"
                    }`}
                    aria-live="polite"
                  >
                    {loginType === "admin" ? (
                      <p className="text-xs font-medium text-blue-300/90 pt-1">Super admin sign-in</p>
                    ) : loginType === "shop" ? (
                      <p className="text-xs font-medium text-emerald-300/90 pt-1">Shop ID detected</p>
                    ) : null}
                  </div>
                </div>

                {loginType === "shop" ? (
                  <div className="space-y-2">
                    <label htmlFor="login-staff-username" className="block text-xs font-medium text-slate-400">
                      Staff username <span className="text-slate-500 font-normal">(optional)</span>
                    </label>
                    <div className="flex items-center gap-3 rounded-xl bg-slate-950/50 px-3.5 py-0.5 ring-1 ring-inset ring-white/10 focus-within:ring-2 focus-within:ring-white/20">
                      <User className="w-5 h-5 text-slate-500 shrink-0" strokeWidth={1.75} aria-hidden />
                      <input
                        type="text"
                        id="login-staff-username"
                        name="staffUsername"
                        value={staffUsername}
                        onChange={(e) => setStaffUsername(e.target.value)}
                        placeholder="Staff username"
                        inputMode="text"
                        autoComplete="username"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        enterKeyHint="next"
                        aria-label="Staff username"
                        className="min-h-[44px] flex-1 bg-transparent py-2.5 text-[15px] text-white placeholder:text-slate-500 outline-none border-0"
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 leading-snug">
                      Or combine: <span className="font-mono text-slate-400">SHOP1:username</span>
                    </p>
                  </div>
                ) : null}

                <div className="space-y-2">
                  <label htmlFor="login-password" className="sr-only">
                    Password
                  </label>
                  <div className="flex items-center gap-3 rounded-xl bg-slate-950/50 px-3.5 py-0.5 ring-1 ring-inset ring-white/10 focus-within:ring-2 focus-within:ring-white/20">
                    <Lock className="w-5 h-5 text-slate-500 shrink-0" strokeWidth={1.75} aria-hidden />
                    <input
                      type="password"
                      id="login-password"
                      name="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password"
                      required
                      autoComplete="current-password"
                      spellCheck={false}
                      enterKeyHint="go"
                      aria-label="Password"
                      className="min-h-[48px] flex-1 bg-transparent py-3 text-[15px] text-white placeholder:text-slate-500 outline-none border-0"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl min-h-[48px] px-4 py-3 text-[15px] font-semibold text-white bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 shadow-lg shadow-cyan-950/40 ring-1 ring-white/10 transition hover:brightness-110 active:brightness-95 disabled:opacity-45 disabled:pointer-events-none disabled:shadow-none"
                >
                  {loading ? "Signing in…" : "Log In"}
                </button>
              </form>
            </div>

            <div className="mt-8">
              <InstallAppButton variant="dark" className="w-full opacity-90 hover:opacity-100 transition-opacity" />
            </div>
          </div>
        </section>
      </div>

      <footer className="shrink-0 border-t border-white/[0.06] py-4 px-6 text-center">
        <p className="text-[11px] sm:text-xs text-slate-500">
          © {year} Airasoft POS. All rights reserved.
        </p>
      </footer>
    </main>
  );
}
