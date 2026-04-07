"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type Blacklisted = { id: number; imei: string; reason: string | null; createdAt: string };

const inputBase = "px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white";

export default function BlacklistedIMEIPage() {
  const [list, setList] = useState<Blacklisted[]>([]);
  const [imei, setImei] = useState("");
  const [reason, setReason] = useState("Reported stolen");
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  useEffect(() => {
    fetch("/api/blacklisted-imeis", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setList(Array.isArray(data) ? data : []))
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = imei.trim();
    if (!trimmed) {
      setToast({ message: "Enter IMEI", type: "error" });
      return;
    }
    setAdding(true);
    setToast(null);
    try {
      const res = await fetch("/api/blacklisted-imeis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ imei: trimmed, reason: reason || "Reported stolen" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to add");
      setToast({ message: "IMEI added to blacklist", type: "success" });
      setImei("");
      setList((prev) => [{ id: data.id, imei: data.imei, reason: data.reason, createdAt: data.createdAt }, ...prev]);
    } catch (err) {
      setToast({ message: err instanceof Error ? err.message : "Failed", type: "error" });
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/used-phones" className="text-slate-500 hover:text-slate-700">
          ← Used Phones
        </Link>
        <h2 className="text-lg font-semibold text-slate-900">Blacklisted IMEIs</h2>
      </div>

      {toast && (
        <div
          className={`rounded-lg px-4 py-3 text-sm ${
            toast.type === "success" ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800"
          }`}
        >
          {toast.message}
        </div>
      )}

      <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 max-w-md">
        <h3 className="text-sm font-medium text-slate-700 mb-3">Add IMEI to Blacklist</h3>
        <form onSubmit={handleAdd} className="flex flex-wrap gap-3">
          <input
            type="text"
            value={imei}
            onChange={(e) => setImei(e.target.value)}
            placeholder="15-digit IMEI"
            className={inputBase}
            maxLength={15}
          />
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason"
            className={inputBase}
          />
          <button
            type="submit"
            disabled={adding}
            className="px-4 py-2 rounded-lg bg-rose-600 text-white text-sm font-medium hover:bg-rose-700 disabled:opacity-50"
          >
            {adding ? "Adding..." : "Add"}
          </button>
        </form>
        <p className="text-xs text-slate-500 mt-2">
          Blacklisted IMEIs show a warning during used phone intake.
        </p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-slate-700">IMEI</th>
              <th className="text-left px-4 py-3 font-medium text-slate-700">Reason</th>
              <th className="text-left px-4 py-3 font-medium text-slate-700">Added</th>
            </tr>
          </thead>
          <tbody>
            {list.map((item) => (
              <tr key={item.id} className="border-b border-slate-100">
                <td className="px-4 py-3 font-mono">{item.imei}</td>
                <td className="px-4 py-3">{item.reason ?? "—"}</td>
                <td className="px-4 py-3 text-slate-500">
                  {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.length === 0 && !loading && (
          <div className="p-8 text-center text-slate-500">No blacklisted IMEIs</div>
        )}
      </div>
    </div>
  );
}
