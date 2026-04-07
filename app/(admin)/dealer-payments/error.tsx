"use client";

import Link from "next/link";

export default function DealerPaymentsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="p-6 space-y-4">
      <h2 className="text-lg font-semibold text-slate-900">Something went wrong</h2>
      <p className="text-sm text-slate-600">{error.message}</p>
      <div className="flex gap-3">
        <button
          onClick={reset}
          className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
        >
          Try again
        </button>
        <Link
          href="/dealers"
          className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50"
        >
          Back to Dealers
        </Link>
      </div>
    </div>
  );
}
