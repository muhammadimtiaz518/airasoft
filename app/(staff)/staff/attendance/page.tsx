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

export default function StaffAttendancePage() {
  const [attendance, setAttendance] = useState<AttendanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [checkedIn, setCheckedIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAttendance = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const res = await fetch(
        `/api/staff/attendance?from=${today}&to=${today}`,
        { credentials: "include" }
      );
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setAttendance(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
      setAttendance([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.resolve(null)))
      .then((me: { id?: number } | null) => {
        const today = new Date().toISOString().slice(0, 10);
        const myOpen = attendance.find(
          (a) => a.user.id === me?.id && a.date.startsWith(today) && !a.logoutTime
        );
        setCheckedIn(!!myOpen);
      })
      .catch(() => {});
  }, [attendance]);

  const handleCheckInOut = async () => {
    setChecking(true);
    setError(null);
    try {
      const res = await fetch("/api/staff/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action: checkedIn ? "CHECK_OUT" : "CHECK_IN" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setCheckedIn(!checkedIn);
      fetchAttendance();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setChecking(false);
    }
  };

  const formatTime = (s: string | null) => {
    if (!s) return "—";
    try {
      return new Date(s).toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return s;
    }
  };

  const formatDate = (s: string) => {
    try {
      return new Date(s).toLocaleDateString("en-CA", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
    } catch {
      return s;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link href="/staff" className="text-sm text-slate-500 hover:text-slate-700 mb-1 inline-block">
            ← Staff
          </Link>
          <h1 className="text-xl font-bold text-slate-900">Staff Attendance</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Check in / Check out and view attendance history
          </p>
        </div>
        <button
          onClick={handleCheckInOut}
          disabled={checking}
          className={`px-4 py-2.5 rounded-lg text-sm font-medium ${
            checkedIn
              ? "bg-rose-600 text-white hover:bg-rose-500"
              : "bg-emerald-600 text-white hover:bg-emerald-500"
          } disabled:opacity-50`}
        >
          {checking ? "…" : checkedIn ? "Check Out" : "Check In"}
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <h2 className="px-4 py-3 bg-slate-50 font-medium text-slate-800 border-b border-slate-200">
          Today&apos;s Attendance
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 font-medium text-slate-600">Staff</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Date</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Check In</th>
                <th className="text-left px-4 py-3 font-medium text-slate-600">Check Out</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                    Loading…
                  </td>
                </tr>
              ) : attendance.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                    No attendance records for today
                  </td>
                </tr>
              ) : (
                attendance.map((a) => (
                  <tr key={a.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-800">
                      {a.user.name || a.user.username}
                    </td>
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
    </div>
  );
}
