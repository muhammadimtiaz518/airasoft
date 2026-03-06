"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type AttendanceRow = {
  id: number;
  loginTime: string;
  logoutTime: string | null;
  date: string;
  user: { id: number; username: string; name: string | null; role: string };
};

export default function DashboardStaffAttendancePage() {
  const [attendance, setAttendance] = useState<AttendanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().slice(0, 10);
  });
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));

  const fetchAttendance = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/staff/attendance?from=${from}&to=${to}`, { credentials: "include" });
      if (res.status === 403) {
        setError("Only owner or manager can view full attendance history.");
        setAttendance([]);
        return;
      }
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setAttendance(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
      setAttendance([]);
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  const formatTime = (s: string | null) => {
    if (!s) return "—";
    try {
      return new Date(s).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    } catch {
      return s;
    }
  };

  const formatDate = (s: string) => {
    try {
      return new Date(s).toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" });
    } catch {
      return s;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link href="/dashboard" className="text-sm text-slate-500 hover:text-slate-700 mb-1 inline-block">
            ← Dashboard
          </Link>
          <h1 className="text-xl font-bold text-slate-900">Staff Attendance</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            View check-in / check-out history. Staff can check in/out from Staff → Attendance.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200"
          />
          <span className="text-slate-500">to</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-4 py-3 font-medium text-slate-600">Staff Name</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Date</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Check In</th>
              <th className="text-left px-4 py-3 font-medium text-slate-600">Check Out</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">Loading…</td>
              </tr>
            ) : attendance.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-500">No attendance for this period</td>
              </tr>
            ) : (
              attendance.map((a) => (
                <tr key={a.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-800">{a.user.name || a.user.username}</td>
                  <td className="px-4 py-3 text-slate-600">{formatDate(a.date)}</td>
                  <td className="px-4 py-3 text-slate-600">{formatTime(a.loginTime)}</td>
                  <td className="px-4 py-3 text-slate-600">{formatTime(a.logoutTime)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
