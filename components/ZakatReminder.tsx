"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";

type ReminderData = {
  show: boolean;
  totalAssets?: number;
  zakatPayable?: number;
  dueDate?: string;
  daysUntilDue?: number;
};

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
}

export default function ZakatReminder() {
  const [data, setData] = useState<ReminderData | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    fetch("/api/islamic-finance/zakat/reminder", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => setData(null));
  }, []);

  if (!data?.show || dismissed || data.totalAssets == null || data.zakatPayable == null) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">
      <div className="rounded-xl bg-white shadow-xl max-w-md w-full p-6 border border-slate-200">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">Zakat Reminder</h2>
        <div className="space-y-3 mb-6">
          <div className="flex justify-between text-sm">
            <span className="text-slate-600">Total Assets</span>
            <span className="font-medium">{formatCurrency(data.totalAssets)} PKR</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-600">Estimated Zakat</span>
            <span className="font-medium text-emerald-700">{formatCurrency(data.zakatPayable)} PKR</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-600">Due Date</span>
            <span className="font-medium">{data.dueDate ?? "—"}</span>
          </div>
        </div>
        <div className="flex gap-3">
          <Link
            href="/reports/zakat"
            className="flex-1 px-4 py-2.5 rounded-lg bg-slate-800 text-white text-sm font-medium text-center hover:bg-slate-700"
          >
            View Details
          </Link>
          <Link
            href="/reports/zakat"
            className="flex-1 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-medium text-center hover:bg-emerald-700"
          >
            Mark Paid
          </Link>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="px-4 py-2.5 rounded-lg border border-slate-200 text-slate-600 text-sm font-medium hover:bg-slate-50"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
