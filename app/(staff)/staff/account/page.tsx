"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function StaffAccountPage() {
  const router = useRouter();
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        setName(d?.name?.trim() || d?.username || null);
      })
      .catch(() => {});
  }, []);

  const logout = async () => {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
      router.replace("/login");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-full bg-white px-4 py-6">
      <h1 className="text-lg font-semibold text-slate-900">Profile</h1>
      <p className="mt-4 text-sm text-slate-600">{name || "Staff"}</p>
      <button
        type="button"
        onClick={logout}
        disabled={busy}
        className="mt-6 w-full min-h-[48px] rounded-xl bg-slate-900 text-white font-semibold text-sm disabled:opacity-50"
      >
        {busy ? "Signing out..." : "Log out"}
      </button>
    </div>
  );
}
