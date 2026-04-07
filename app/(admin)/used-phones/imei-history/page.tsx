"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

type HistoryEntry = { id: number; imei: string; event: string; referenceType: string | null; referenceId: string | null; date: string };

const inputBase = "px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white";

function IMEIHistoryContent() {
  const searchParams = useSearchParams();
  const imeiFromUrl = searchParams.get("imei") ?? "";
  const [imei, setImei] = useState(imeiFromUrl);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setImei(imeiFromUrl);
  }, [imeiFromUrl]);

  useEffect(() => {
    if (!imei.trim()) {
      setHistory([]);
      return;
    }
    setLoading(true);
    fetch("/api/imei-history?imei=" + encodeURIComponent(imei.trim()), { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setHistory(Array.isArray(d) ? d : []))
      .catch(() => setHistory([]))
      .finally(() => setLoading(false));
  }, [imei]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/used-phones" className="text-slate-500 hover:text-slate-700">
          ← Used Phones
        </Link>
        <h2 className="text-lg font-semibold text-slate-900">IMEI History</h2>
      </div>

      <div className="flex gap-3">
        <input
          type="text"
          value={imei}
          onChange={(e) => setImei(e.target.value)}
          placeholder="Enter IMEI (15 digits)"
          className={inputBase}
          maxLength={15}
          style={{ minWidth: 200 }}
        />
        <button
          onClick={() => setImei(imei)}
          className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
        >
          Search
        </button>
      </div>

      {loading ? (
        <div className="text-slate-500">Loading...</div>
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Date</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Event</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Reference</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.id} className="border-b border-slate-100">
                  <td className="px-4 py-3">{new Date(h.date).toLocaleString()}</td>
                  <td className="px-4 py-3 font-medium">{h.event}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {h.referenceType} {h.referenceId ? `#${h.referenceId}` : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {history.length === 0 && imei.trim() && !loading && (
            <div className="p-8 text-center text-slate-500">No history for this IMEI</div>
          )}
        </div>
      )}
    </div>
  );
}

export default function UsedPhoneIMEIHistoryPage() {
  return (
    <Suspense fallback={<div className="p-6 text-slate-500">Loading...</div>}>
      <IMEIHistoryContent />
    </Suspense>
  );
}
