"use client";

import Link from "next/link";
import { CalculatorPanel } from "@/components/tools/CalculatorPanel";

export default function CalculatorPage() {
  return (
    <div className="min-h-full flex flex-col items-center justify-center p-6 bg-slate-50/80">
      <div className="mb-4 self-start">
        <Link
          href="/dashboard"
          className="text-sm font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1"
        >
          ← Back to dashboard
        </Link>
      </div>
      <div className="w-full flex flex-col items-center">
        <h1 className="text-xl font-bold text-slate-900 mb-4">Calculator</h1>
        <CalculatorPanel />
      </div>
    </div>
  );
}
