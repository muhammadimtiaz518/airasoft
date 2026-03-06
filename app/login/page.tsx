"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";

const FaceLogin = dynamic(() => import("@/components/FaceLogin"), { ssr: false });

export default function LoginPage() {
  const [usernameOrEmail, setUsernameOrEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showFaceLogin, setShowFaceLogin] = useState(false);
  const router = useRouter();

  const getDeviceId = () => {
    if (typeof window === "undefined") return "";
    let id = localStorage.getItem("airasoft_device_id");
    if (!id) {
      id = (crypto.randomUUID?.() ?? "dev-" + Date.now() + "-" + Math.random().toString(36).slice(2));
      localStorage.setItem("airasoft_device_id", id);
    }
    return id;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const deviceId = getDeviceId();
      const deviceName = typeof navigator !== "undefined" ? `${navigator.userAgent.slice(0, 50)}` : "";
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: usernameOrEmail.trim(),
          phoneOrEmail: usernameOrEmail.trim(),
          password,
          deviceId,
          deviceName,
        }),
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Login failed");
        return;
      }
      const role = data.role ?? "";
      if (role === "SUPER_ADMIN") {
        router.push("/admin/dashboard");
      } else if (["OWNER", "SHOP_ADMIN"].includes(role)) {
        router.push("/dashboard");
      } else {
        router.push("/pos");
      }
      router.refresh();
    } catch {
      setError("Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#0f172a] flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <div className="bg-slate-800/60 rounded-xl border border-slate-700/50 p-6 shadow-xl">
          <h1 className="text-2xl font-bold text-white text-center mb-6">
            Airasoft
          </h1>

          {showFaceLogin ? (
            <FaceLogin
              onCancel={() => setShowFaceLogin(false)}
              onError={(msg) => setError(msg)}
            />
          ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <div className="rounded-lg px-3 py-2 text-sm bg-rose-500/20 text-rose-300">
                {error}
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1.5">
                Username or email
              </label>
              <input
                type="text"
                value={usernameOrEmail}
                onChange={(e) => setUsernameOrEmail(e.target.value)}
                placeholder="admin, demo, or your email"
                required
                autoComplete="username"
                className="w-full px-4 py-2.5 rounded-lg bg-slate-700/80 text-white placeholder-slate-500 border border-slate-600 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30 outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-400 mb-1.5">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                required
                className="w-full px-4 py-2.5 rounded-lg bg-slate-700/80 text-white placeholder-slate-500 border border-slate-600 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30 outline-none transition-all"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition-all disabled:opacity-50"
            >
              {loading ? "Logging in…" : "Login"}
            </button>

            <button
              type="button"
              onClick={() => setShowFaceLogin(true)}
              className="w-full py-2.5 rounded-lg border border-slate-600 text-slate-400 hover:text-white hover:border-slate-500 transition-all text-sm"
            >
              Login with Face Scan
            </button>
          </form>
          )}
        </div>
      </div>
    </main>
  );
}
