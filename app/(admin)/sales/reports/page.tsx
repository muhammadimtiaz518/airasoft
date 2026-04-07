import Link from "next/link";

export default function SalesReportsPage() {
  return (
    <div className="space-y-6">
      <div>
        <Link href="/sales" className="text-sm font-medium text-slate-500 hover:text-slate-700 mb-1 inline-block">
          ← Sales
        </Link>
        <h2 className="text-lg font-semibold text-slate-900">Sales Reports</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          href="/reports/warranty"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">Warranty Report</h3>
          <p className="text-sm text-slate-500 mt-1">
            IMEI warranty status and expiry tracking
          </p>
        </Link>
      </div>
    </div>
  );
}
