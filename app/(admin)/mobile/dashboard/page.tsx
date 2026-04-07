"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";

type Summary = {
  todaySales: number;
  todayProfit: number;
  stockValue: number;
  customerDue: number;
  supplierDue: number;
  staffAttendanceToday: Array<{
    id: number;
    loginTime: string;
    logoutTime: string | null;
    user: { id: number; name: string | null; username: string; role: string };
  }>;
};

type Notification = {
  id: string;
  type: string;
  title: string;
  message: string;
  severity: string;
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

const cardClass =
  "rounded-xl border border-slate-200 bg-white p-4 shadow-sm";

export default function MobileDashboard() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [summaryRes, notifRes] = await Promise.all([
        fetch("/api/dashboard/summary", { credentials: "include" }),
        fetch("/api/notifications", { credentials: "include" }),
      ]);
      const summaryData = await summaryRes.json();
      const notifData = await notifRes.json();
      if (!summaryRes.ok) {
        throw new Error(summaryData.error ?? "Failed to load");
      }
      setSummary({
        todaySales: summaryData.todaySales ?? 0,
        todayProfit: summaryData.todayProfit ?? 0,
        stockValue: summaryData.stockValue ?? 0,
        customerDue: (summaryData.khataBalance ?? 0) + (summaryData.customerBalance ?? 0),
        supplierDue: summaryData.supplierDue ?? 0,
        staffAttendanceToday: summaryData.staffAttendanceToday ?? [],
      });
      setNotifications(Array.isArray(notifData.notifications) ? notifData.notifications : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading) {
    return (
      <div className="p-4 space-y-4 max-w-md mx-auto">
        <div className="h-8 w-48 rounded bg-slate-200 animate-pulse" />
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className={cardClass}>
              <div className="h-3 w-20 rounded bg-slate-200 animate-pulse" />
              <div className="h-6 w-16 rounded bg-slate-200 animate-pulse mt-2" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 max-w-md mx-auto">
        <h2 className="text-lg font-semibold text-slate-900">Something went wrong</h2>
        <p className="text-slate-600 mt-2">{error}</p>
        <button
          type="button"
          onClick={fetchData}
          className="mt-4 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium"
        >
          Try again
        </button>
      </div>
    );
  }

  const s = summary!;

  return (
    <div className="p-4 pb-8 max-w-md mx-auto">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold text-slate-900">Owner Dashboard</h1>
        <Link
          href="/dashboard"
          className="text-sm text-slate-600 hover:text-slate-900"
        >
          Full →
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-6">
        <div className={cardClass}>
          <p className="text-xs font-medium text-slate-500 uppercase">Today Sales</p>
          <p className="text-lg font-bold text-slate-900 mt-1">
            {formatCurrency(s.todaySales)}
          </p>
        </div>
        <div className={cardClass}>
          <p className="text-xs font-medium text-slate-500 uppercase">Today Profit</p>
          <p
            className={`text-lg font-bold mt-1 ${
              s.todayProfit >= 0 ? "text-emerald-700" : "text-rose-700"
            }`}
          >
            {formatCurrency(s.todayProfit)}
          </p>
        </div>
        <div className={cardClass}>
          <p className="text-xs font-medium text-slate-500 uppercase">Stock Value</p>
          <p className="text-lg font-bold text-slate-900 mt-1">
            {formatCurrency(s.stockValue)}
          </p>
        </div>
        <div className={cardClass}>
          <p className="text-xs font-medium text-slate-500 uppercase">Customer Due</p>
          <p className="text-lg font-bold text-amber-700 mt-1">
            {formatCurrency(s.customerDue)}
          </p>
        </div>
        <div className={cardClass}>
          <p className="text-xs font-medium text-slate-500 uppercase">Supplier Due</p>
          <p className="text-lg font-bold text-rose-700 mt-1">
            {formatCurrency(s.supplierDue)}
          </p>
        </div>
      </div>

      <div className={cardClass + " mb-6"}>
        <p className="text-xs font-medium text-slate-500 uppercase mb-2">Staff Attendance</p>
        <div className="space-y-2">
          {s.staffAttendanceToday.length === 0 ? (
            <p className="text-sm text-slate-500">No check-ins today</p>
          ) : (
            s.staffAttendanceToday.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between text-sm"
              >
                <span className="font-medium text-slate-800">
                  {a.user.name || a.user.username}
                </span>
                <span className="text-slate-500">
                  {a.logoutTime ? "Out" : "In"}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {notifications.length > 0 && (
        <div className={cardClass}>
          <p className="text-xs font-medium text-slate-500 uppercase mb-2">Alerts</p>
          <div className="space-y-2">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`text-sm p-2 rounded-lg ${
                  n.severity === "error"
                    ? "bg-red-50 text-red-800"
                    : n.severity === "warning"
                    ? "bg-amber-50 text-amber-800"
                    : "bg-slate-50 text-slate-700"
                }`}
              >
                <span className="font-medium">{n.title}:</span> {n.message}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
