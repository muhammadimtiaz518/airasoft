"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type BackupFile = { name: string; date: string; size: number };

function formatSize(bytes: number): string {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

export default function BackupRestorePage() {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [files, setFiles] = useState<BackupFile[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const fetchHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch("/api/backup/list", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setFiles(data.files ?? []);
      }
    } catch {
      setFiles([]);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const role = String(d?.role ?? "").toUpperCase();
        if (role && !["OWNER", "MANAGER", "SUPER_ADMIN", "SHOP_ADMIN"].includes(role)) {
          router.replace("/dashboard");
        }
      })
      .catch(() => {});
  }, [router]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleCreateBackup = async () => {
    setCreating(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch("/api/backup/create?save=1", {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to create backup");
      }
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const filename = data._filename || `airasoft-backup-${new Date().toISOString().slice(0, 10)}.json`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      setSuccess("Backup created and downloaded.");
      fetchHistory();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCreating(false);
    }
  };

  const handleRestoreClick = () => {
    fileInputRef.current?.click();
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoring(true);
    setError(null);
    setSuccess(null);
    try {
      const text = await file.text();
      const backup = JSON.parse(text);
      const res = await fetch("/api/backup/restore", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ backup }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to restore backup");
      setSuccess(data.message || "Restore completed.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRestoring(false);
      e.target.value = "";
    }
  };

  const handleDownload = async (name: string) => {
    try {
      const res = await fetch(`/api/backup/file?name=${encodeURIComponent(name)}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Download failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const handleDelete = async (name: string) => {
    if (!confirm(`Delete backup "${name}"?`)) return;
    try {
      const res = await fetch(`/api/backup/file?name=${encodeURIComponent(name)}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Delete failed");
      setSuccess("Backup deleted.");
      fetchHistory();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/settings" className="text-slate-500 hover:text-slate-700">
          ← Settings
        </Link>
        <h1 className="text-xl font-semibold text-slate-900">Backup & Restore</h1>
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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Manual Backup Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900 mb-2">Manual Backup</h2>
          <p className="text-sm text-slate-500 mb-4">
            Export database to JSON. Includes users, products, inventory, sales, customers, khata, suppliers, ledger.
          </p>
          <button
            onClick={handleCreateBackup}
            disabled={creating}
            className="w-full px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
          >
            {creating ? "Creating…" : "Create Backup"}
          </button>
        </div>

        {/* Restore Backup Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900 mb-2">Restore Backup</h2>
          <p className="text-sm text-slate-500 mb-4">
            Upload a JSON backup file to restore. Owner only. Replaces existing records.
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={handleRestoreFile}
          />
          <button
            onClick={handleRestoreClick}
            disabled={restoring}
            className="w-full px-4 py-2.5 text-sm font-medium rounded-lg border border-amber-500 text-amber-700 hover:bg-amber-50 disabled:opacity-50"
          >
            {restoring ? "Restoring…" : "Restore Backup"}
          </button>
        </div>

        {/* Auto Backup Info Card */}
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900 mb-2">Auto Backup</h2>
          <p className="text-sm text-slate-500 mb-4">
            Automatic daily backup runs every 24 hours. Files saved to /backups folder. Schedule via cron:
          </p>
          <code className="block text-xs text-slate-600 bg-slate-100 p-3 rounded-lg overflow-x-auto">
            0 2 * * * curl -X POST -H &quot;Authorization: Bearer $CRON_SECRET&quot; https://your-domain.com/api/backup/auto
          </code>
        </div>
      </div>

      {/* Backup History Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">Backup History</h2>
        {loadingHistory ? (
          <p className="text-sm text-slate-500">Loading…</p>
        ) : files.length === 0 ? (
          <p className="text-sm text-slate-500">No backup files yet. Create a backup to get started.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="text-left py-2 font-medium text-slate-600">Date</th>
                  <th className="text-left py-2 font-medium text-slate-600">File</th>
                  <th className="text-right py-2 font-medium text-slate-600">Size</th>
                  <th className="text-right py-2 font-medium text-slate-600">Actions</th>
                </tr>
              </thead>
              <tbody>
                {files.map((f) => (
                  <tr key={f.name} className="border-b border-slate-100 hover:bg-slate-50/50">
                    <td className="py-2 text-slate-600">
                      {new Date(f.date).toLocaleString()}
                    </td>
                    <td className="py-2 text-slate-800 truncate max-w-[200px]" title={f.name}>
                      {f.name}
                    </td>
                    <td className="py-2 text-right text-slate-600">
                      {formatSize(f.size)}
                    </td>
                    <td className="py-2 text-right">
                      <button
                        onClick={() => handleDownload(f.name)}
                        className="text-slate-600 hover:text-slate-800 mr-3"
                      >
                        Download
                      </button>
                      <button
                        onClick={() => handleDelete(f.name)}
                        className="text-rose-600 hover:text-rose-700"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
