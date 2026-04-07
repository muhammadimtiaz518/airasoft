"use client";

import React, { useState, useEffect, useCallback } from "react";

type Health = {
  database: { status: string; responseTimeMs: number };
  api: { status: string; responseTimeMs: number };
  logs: { status: string };
  storage: { status: string };
  lastChecked: string;
};

type Report = {
  id: string;
  type: string;
  message: string;
  severity: string;
  createdAt: string;
};

export default function AdminAIDoctorPage() {
  const [health, setHealth] = useState<Health | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [loadingHealth, setLoadingHealth] = useState(true);
  const [loadingReports, setLoadingReports] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [applying, setApplying] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [viewFixId, setViewFixId] = useState<string | null>(null);
  const [applyConfirm, setApplyConfirm] = useState<{ reportId: string; action: string } | null>(null);

  const fetchHealth = useCallback(async () => {
    setLoadingHealth(true);
    try {
      const res = await fetch("/api/admin/ai-doctor/health", { credentials: "include" });
      if (res.ok) setHealth(await res.json());
    } catch {
      setError("Failed to load health");
    } finally {
      setLoadingHealth(false);
    }
  }, []);

  const fetchReports = useCallback(async () => {
    setLoadingReports(true);
    try {
      const res = await fetch("/api/admin/ai-doctor/reports?limit=50", { credentials: "include" });
      if (res.ok) setReports(await res.json());
    } catch {
      setError("Failed to load reports");
    } finally {
      setLoadingReports(false);
    }
  }, []);

  useEffect(() => {
    fetchHealth();
  }, [fetchHealth]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const runScan = async () => {
    setScanning(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/admin/ai-doctor/scan", {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Scan failed");
        return;
      }
      setSuccess(`Scan complete. ${data.count ?? 0} issue(s) recorded.`);
      fetchReports();
    } catch {
      setError("Scan failed");
    } finally {
      setScanning(false);
    }
  };

  const applyFix = async (reportId: string, action: string) => {
    setApplying(reportId);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/admin/ai-doctor/apply-fix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ reportId, action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Apply fix failed");
        return;
      }
      setSuccess(data.message ?? "Fix applied.");
      setApplyConfirm(null);
      fetchHealth();
    } catch {
      setError("Apply fix failed");
    } finally {
      setApplying(null);
    }
  };

  const statusColor = (s: string) => {
    const v = (s || "").toLowerCase();
    if (v === "ok" || v === "good") return "text-emerald-600 bg-emerald-50 border-emerald-200";
    if (v === "warning") return "text-amber-600 bg-amber-50 border-amber-200";
    return "text-rose-600 bg-rose-50 border-rose-200";
  };

  const severityBadge = (s: string) => {
    const v = (s || "").toUpperCase();
    if (v === "ERROR") return "bg-rose-100 text-rose-700";
    if (v === "WARNING") return "bg-amber-100 text-amber-700";
    return "bg-slate-100 text-slate-600";
  };

  const suggestionFromMessage = (msg: string) => {
    const i = msg.indexOf("Suggestion:");
    return i >= 0 ? msg.slice(i).replace(/^Suggestion:\s*/i, "").trim() : msg;
  };

  const issueFromMessage = (msg: string) => {
    const i = msg.indexOf("| Suggestion:");
    return i >= 0 ? msg.slice(0, i).trim() : msg;
  };

  const fixActionForReport = (r: Report): string => {
    if (r.message.toLowerCase().includes("index") && r.message.toLowerCase().includes("product")) {
      return "create_index_product_name";
    }
    return "view_only";
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">AI System Doctor</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Monitor errors, performance, and health. AI suggests fixes; you approve before any change.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {success}
        </div>
      )}

      {/* System Health Monitor */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-medium text-slate-800">System Health Monitor</h3>
          <button
            type="button"
            onClick={fetchHealth}
            disabled={loadingHealth}
            className="text-sm text-slate-600 hover:text-slate-900 disabled:opacity-50"
          >
            Refresh
          </button>
        </div>
        <div className="p-4">
          {loadingHealth && !health ? (
            <p className="text-sm text-slate-500">Checking…</p>
          ) : health ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className={`rounded-lg border px-4 py-3 ${statusColor(health.database.status)}`}>
                <p className="text-xs font-medium uppercase tracking-wide opacity-80">Database</p>
                <p className="font-semibold mt-0.5">{health.database.status}</p>
                <p className="text-xs mt-0.5">{health.database.responseTimeMs} ms</p>
              </div>
              <div className={`rounded-lg border px-4 py-3 ${statusColor(health.api.status)}`}>
                <p className="text-xs font-medium uppercase tracking-wide opacity-80">API</p>
                <p className="font-semibold mt-0.5">{health.api.status}</p>
                <p className="text-xs mt-0.5">{health.api.responseTimeMs} ms</p>
              </div>
              <div className={`rounded-lg border px-4 py-3 ${statusColor(health.logs.status)}`}>
                <p className="text-xs font-medium uppercase tracking-wide opacity-80">Logs</p>
                <p className="font-semibold mt-0.5">{health.logs.status}</p>
              </div>
              <div className={`rounded-lg border px-4 py-3 ${statusColor(health.storage.status)}`}>
                <p className="text-xs font-medium uppercase tracking-wide opacity-80">Storage</p>
                <p className="font-semibold mt-0.5">{health.storage.status}</p>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* AI Issue Detection — Run Scan */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
          <h3 className="font-medium text-slate-800">AI Issue Detection</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Detects slow queries, large log tables, and suggests fixes. No changes are made until you apply a fix.
          </p>
        </div>
        <div className="p-4">
          <button
            type="button"
            onClick={runScan}
            disabled={scanning}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {scanning ? "Scanning…" : "Run System Scan"}
          </button>
        </div>
      </div>

      {/* AI Fix Suggestions */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-medium text-slate-800">AI Fix Suggestions</h3>
          <button
            type="button"
            onClick={fetchReports}
            disabled={loadingReports}
            className="text-sm text-slate-600 hover:text-slate-900 disabled:opacity-50"
          >
            Refresh
          </button>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500 mb-3">
            AI cannot modify the system directly. Admin approval required to apply any fix.
          </p>
          {loadingReports && !reports.length ? (
            <p className="text-sm text-slate-500">Loading reports…</p>
          ) : reports.length === 0 ? (
            <p className="text-sm text-slate-500">No reports yet. Run a system scan to detect issues.</p>
          ) : (
            <ul className="space-y-3">
              {reports.map((r) => {
                const suggestion = suggestionFromMessage(r.message);
                const issue = issueFromMessage(r.message);
                const action = fixActionForReport(r);
                const canApply = action !== "view_only";
                const confirming = applyConfirm?.reportId === r.id;

                return (
                  <li
                    key={r.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/50 p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900">
                          {r.type === "FIX_SUGGESTION" ? "Suggestion" : "Issue"}: {issue}
                        </p>
                        <p className="text-sm text-slate-600 mt-1">
                          Suggestion: {suggestion}
                        </p>
                        <span className={`inline-block mt-2 text-xs px-2 py-0.5 rounded ${severityBadge(r.severity)}`}>
                          {r.severity}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setViewFixId(viewFixId === r.id ? null : r.id)}
                          className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
                        >
                          View Fix
                        </button>
                        {canApply ? (
                          confirming ? (
                            <>
                              <button
                                type="button"
                                onClick={() => applyFix(r.id, action)}
                                disabled={applying === r.id}
                                className="px-3 py-1.5 text-sm rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                              >
                                {applying === r.id ? "Applying…" : "Confirm Apply"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setApplyConfirm(null)}
                                className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setApplyConfirm({ reportId: r.id, action })}
                              className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
                            >
                              Apply Fix
                            </button>
                          )
                        ) : (
                          <span className="px-3 py-1.5 text-sm text-slate-500">Manual fix required</span>
                        )}
                      </div>
                    </div>
                    {viewFixId === r.id && (
                      <div className="mt-3 pt-3 border-t border-slate-200">
                        <p className="text-xs font-medium text-slate-500 uppercase">Fix details</p>
                        <p className="text-sm text-slate-700 mt-1">{suggestion}</p>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
