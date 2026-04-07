"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = [
  { href: "/staff", label: "Staff List" },
  { href: "/staff/new", label: "Add Staff" },
  { href: "/staff/permissions", label: "Permissions" },
  { href: "/staff/attendance", label: "Attendance" },
  { href: "/staff/tasks", label: "Tasks" },
  { href: "/staff/activity", label: "Activity" },
  { href: "/staff/performance", label: "Performance" },
  { href: "/dashboard/staff/commission", label: "Commission" },
];

/**
 * Desktop staff management UI (owner/manager). URLs stay `/staff`, `/staff/new`, …
 */
export default function StaffManagementLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14">
            <Link href="/staff" className="text-lg font-semibold text-slate-900">
              Staff Management
            </Link>
            <nav className="flex gap-1 overflow-x-auto">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-3 py-2 text-sm font-medium rounded-lg whitespace-nowrap ${
                    pathname === item.href
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">{children}</div>
    </div>
  );
}
