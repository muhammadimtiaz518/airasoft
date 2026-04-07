"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const iconBtnClass =
  "w-14 h-14 rounded-full bg-slate-900 text-white flex items-center justify-center shadow-lg hover:bg-slate-800 hover:scale-105 active:scale-95 transition-all duration-200 flex-shrink-0";

/** Calculator icon (Heroicons style) */
function CalculatorIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"
      />
    </svg>
  );
}

/** Ledger/book icon */
function KhataIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
      />
    </svg>
  );
}

function ToolButton({
  href,
  label,
  icon: Icon,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <Link
      href={href}
      className="group relative flex items-center justify-end gap-2 no-underline"
      aria-label={label}
    >
      <span className="absolute right-full mr-2 px-3 py-1.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg shadow-lg opacity-0 pointer-events-none whitespace-nowrap transition-opacity duration-200 group-hover:opacity-100">
        {label}
      </span>
      <span className={iconBtnClass}>
        <Icon className="w-7 h-7" />
      </span>
    </Link>
  );
}

export function FloatingTools() {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin") ?? false;
  if (isAdminRoute) return null;

  return (
    <div
      className="fixed bottom-6 right-6 z-[9997] flex flex-col gap-3 p-2 rounded-2xl bg-white/95 border border-slate-200/80 shadow-xl backdrop-blur-sm"
      style={{ boxShadow: "0 10px 40px -10px rgba(0,0,0,0.15), 0 0 0 1px rgba(0,0,0,0.04)" }}
    >
      <ToolButton href="/tools/calculator" label="Calculator" icon={CalculatorIcon} />
      <ToolButton href="/tools/khata" label="KhataBook" icon={KhataIcon} />
    </div>
  );
}
