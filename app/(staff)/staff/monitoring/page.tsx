"use client";

import { useEffect, useState } from "react";

type Connection = {
  userId: number;
  username: string;
  name: string | null;
  role: string;
  lastSeen: number;
  status: "ONLINE" | "OFFLINE";
};

type ActiveDevice = {
  userId: number;
  userName: string;
  username: string;
  role: string;
  deviceId: string;
  device: string;
  ip: string | null;
  lastActiveAt: string;
};

export default function StaffMonitoringPage() {
  const [rows, setRows] = useState<Connection[]>([]);
  const [activeDevices, setActiveDevices] = useState<ActiveDevice[]>([]);
  const [activeCount, setActiveCount] = useState(0);
  const [devicesError, setDevicesError] = useState<string | null>(null);
  const [deviceTrackingHint, setDeviceTrackingHint] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/staff/connection", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : { connections: [] }))
      .then((d) => {
        if (!cancelled) setRows(Array.isArray(d.connections) ? d.connections : []);
      })
      .catch(() => {});

    const es = new EventSource("/api/staff/connection/stream");
    const onMsg = (e: MessageEvent) => {
      try {
        const payload = JSON.parse(String(e.data)) as { connections?: Connection[] };
        if (Array.isArray(payload.connections)) setRows(payload.connections);
      } catch {
        // ignore malformed frames
      }
    };
    es.addEventListener("staff-connection", onMsg as EventListener);
    return () => {
      cancelled = true;
      es.close();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      void fetch("/api/staff/active-devices", { credentials: "include", cache: "no-store" })
        .then((r) => {
          if (!r.ok) {
            if (r.status === 403) setDevicesError("You need owner or manager access.");
            else setDevicesError("Could not load devices.");
            return null;
          }
          return r.json();
        })
        .then((d) => {
          if (cancelled || !d || typeof d !== "object") return;
          setDevicesError(null);
          setActiveCount(typeof d.count === "number" ? d.count : 0);
          setActiveDevices(Array.isArray(d.devices) ? d.devices : []);
          const tr = d.tracking as { dbReady?: boolean; hint?: string } | undefined;
          setDeviceTrackingHint(
            tr && tr.dbReady === false && typeof tr.hint === "string" ? tr.hint : null
          );
        })
        .catch(() => {
          if (!cancelled) setDevicesError("Could not load devices.");
        });
    };
    load();
    const t = window.setInterval(load, 10_000);
    return () => {
      cancelled = true;
      window.clearInterval(t);
    };
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-900">Staff Connection Monitor</h1>

      <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-emerald-950">
        <p className="text-sm font-semibold">
          {devicesError ? (
            <span className="text-amber-900">{devicesError}</span>
          ) : (
            <>
              <span className="tabular-nums">{activeCount}</span>{" "}
              {activeCount === 1 ? "device" : "devices"} connected
            </>
          )}
        </p>
        <p className="mt-1 text-xs text-emerald-900/80">
          Live when the app sent a ping in the last 30 seconds (heartbeat every 10s).
        </p>
        {deviceTrackingHint ? (
          <p className="mt-2 text-xs text-amber-900 font-medium">{deviceTrackingHint}</p>
        ) : null}
      </div>

      {!devicesError && activeDevices.length > 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-4 py-2 border-b border-slate-100 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
            Active devices
          </div>
          <table className="w-full text-sm">
            <thead className="bg-slate-50/80 text-slate-600">
              <tr>
                <th className="px-4 py-2 text-left">Staff</th>
                <th className="px-4 py-2 text-left">Role</th>
                <th className="px-4 py-2 text-left">Device</th>
                <th className="px-4 py-2 text-left">Last active</th>
              </tr>
            </thead>
            <tbody>
              {activeDevices.map((d) => (
                <tr key={`${d.userId}-${d.deviceId}`} className="border-t border-slate-100">
                  <td className="px-4 py-2 text-slate-800">{d.userName}</td>
                  <td className="px-4 py-2 text-slate-600">{d.role}</td>
                  <td className="px-4 py-2 text-slate-600 max-w-[200px] truncate" title={d.device}>
                    {d.device}
                  </td>
                  <td className="px-4 py-2 text-slate-500 whitespace-nowrap">
                    {new Date(d.lastActiveAt).toLocaleTimeString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-2 text-left">Staff</th>
              <th className="px-4 py-2 text-left">Role</th>
              <th className="px-4 py-2 text-left">Status</th>
              <th className="px-4 py-2 text-left">Last Seen</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className="px-4 py-6 text-slate-500" colSpan={4}>
                  No active staff connections.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.userId} className="border-t border-slate-100">
                  <td className="px-4 py-2 text-slate-800">{r.name || r.username}</td>
                  <td className="px-4 py-2 text-slate-600">{r.role}</td>
                  <td className="px-4 py-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                        r.status === "ONLINE" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      {r.status === "ONLINE" ? "Green • Online" : "Red • Offline"}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-slate-500">{new Date(r.lastSeen).toLocaleTimeString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
